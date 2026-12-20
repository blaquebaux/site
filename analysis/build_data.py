#!/usr/bin/python3
# =============================================================================
# build_data.py - refreshes analysis/data.json for the /analysis/ page.
#
# Pulls ~2y daily bars for the universe from Alpaca (equities SIP + crypto), regresses each ticker on a
# factor basis for real factor loadings, computes trailing stats + a trend/momentum scorecard and a
# global macro-regime read, and writes a same-origin data.json the static page consumes (no CORS, no
# keys in the browser). Run daily (cron or GitHub Action with ALPACA_* secrets), then stage for review.
#   ALPACA_KEY_ID / ALPACA_SECRET_KEY in env.  python3 analysis/build_data.py
# =============================================================================
import os, json, math, urllib.request, urllib.parse, datetime, time
from pathlib import Path
import numpy as np
from market_pair import UNIT_CIK, eligible, reuse_reviewed, unit_closes, validate_pair
from labs_history import history, save
from universe import discover_sec_alpaca_universe

def fetch(u, tries=6):
    for a in range(tries):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=90))
        except urllib.error.HTTPError as e:
            if e.code in (403,429) and a<tries-1: time.sleep(2**a); continue
            raise

H={"APCA-API-KEY-ID":os.environ["ALPACA_KEY_ID"],"APCA-API-SECRET-KEY":os.environ["ALPACA_SECRET_KEY"],"User-Agent":"bb-analysis/1.0"}
from sessions import BASIS, METHOD, MIN_PAIRS, audit, clean, window

cutoff = datetime.datetime.now(datetime.timezone.utc).date() - datetime.timedelta(days=1)
probe = fetch("https://data.alpaca.markets/v2/stocks/bars?symbols=SPY&timeframe=1Day"
              f"&start={cutoff - datetime.timedelta(days=14)}&end={cutoff}T23:59:59Z&adjustment=all&feed=sip")
START, END = window([bar["t"][:10] for bar in probe["bars"]["SPY"] if bar.get("c", 0) > 0], cutoff)
print("Completed session window", START, END)
ROOT = Path(__file__).resolve().parents[1]
if reuse_reviewed(ROOT, END):
    print("Same completed session. Keeping the reviewed Analysis and Labs files unchanged.")
    raise SystemExit(0)

# ---- universe metadata (single source of truth; the page loads this) ----------------
# T: (name, class, sector, [[sleeveLabel,repo]...], skewTag(-1/0/1), riskNote)
def S(*p): return list(p)
U={
 # broad / index
 "SPY":S("S&P 500","US index","Broad",[["bogle","bogle"]],0,"market beta"),
 "VTI":S("US total market","US index","Broad",[["bogle","bogle"]],0,"market beta"),
 "QQQ":S("Nasdaq 100","US index","Growth",[["broad","broad"],["bull","bull"]],-1,"growth beta, deeper drawdowns"),
 "DIA":S("Dow 30","US index","Broad",[["bogle","bogle"]],0,"large-cap beta"),
 "IWM":S("Russell 2000","US index","Small cap",[["bogle","bogle"]],-1,"small-cap beta, higher vol"),
 "RSP":S("S&P equal weight","US index","Broad",[["bogle","bogle"]],0,"equal-weight beta"),
 "MDY":S("S&P MidCap 400","US index","Mid cap",[["bogle","bogle"]],-1,"mid-cap beta"),
 # factor
 "MTUM":S("Momentum factor","Factor ETF","Momentum",[["boom","boom"],["bulwark","bulwark"]],-1,"momentum, crash-prone"),
 "QUAL":S("Quality factor","Factor ETF","Quality",[["buffett","buffett"],["blemish","blemish"]],0,"quality ~ SPY-like"),
 "VLUE":S("Value factor","Factor ETF","Value",[["balanced","balanced"]],0,"value, regime-dependent"),
 "USMV":S("Min-volatility","Factor ETF","Low-vol",[["bunker","bunker"]],0,"low-vol defensive"),
 "SPLV":S("Low volatility","Factor ETF","Low-vol",[["bunker","bunker"]],0,"low-vol defensive"),
 "SIZE":S("Size factor","Factor ETF","Size",[["bogle","bogle"]],-1,"size tilt"),
 # sectors
 "XLK":S("Technology","Sector ETF","Technology",[["broad","broad"]],-1,"growth/tech beta"),
 "XLF":S("Financials","Sector ETF","Financials",[["basel","basel"]],-1,"banks ~ one rate factor"),
 "XLE":S("Energy","Sector ETF","Energy",[["barrel","barrel"]],-1,"commodity/energy beta"),
 "XLV":S("Healthcare","Sector ETF","Healthcare",[["bio","bio"]],0,"defensive-ish sector"),
 "XLP":S("Staples","Sector ETF","Staples",[["belt-tighteners","belt-tighteners"]],1,"defensive, holds in stress"),
 "XLU":S("Utilities","Sector ETF","Utilities",[["bunker","bunker"]],0,"rate-sensitive defensive"),
 "XLY":S("Discretionary","Sector ETF","Discretionary",[["broad","broad"]],-1,"cyclical beta"),
 "XLI":S("Industrials","Sector ETF","Industrials",[["bigbrother","bigbrother"]],-1,"cyclical beta"),
 "XLB":S("Materials","Sector ETF","Materials",[["barrel","barrel"]],-1,"cyclical / commodity"),
 "XLRE":S("Real estate","Sector ETF","Real estate",[["brownstone","brownstone"]],-1,"equity + duration beta"),
 "XLC":S("Communication","Sector ETF","Communication",[["broad","broad"]],-1,"growth/comm beta"),
 "SMH":S("Semiconductors","Industry ETF","Semis",[["broad","broad"]],-1,"high-beta semis"),
 "SOXX":S("Semiconductors","Industry ETF","Semis",[["broad","broad"]],-1,"high-beta semis"),
 "IGV":S("Software","Industry ETF","Software",[["broad","broad"]],-1,"high-beta software"),
 "XBI":S("Biotech","Industry ETF","Biotech",[["bio","bio"]],-1,"idiosyncratic, high dispersion"),
 "KRE":S("Regional banks","Industry ETF","Banks",[["basel","basel"]],-1,"rate/credit-sensitive banks"),
 "ITB":S("Homebuilders","Industry ETF","Homebuild",[["brownstone","brownstone"]],-1,"rate-sensitive cyclical"),
 "XOP":S("Oil & gas E&P","Industry ETF","Energy",[["barrel","barrel"]],-1,"high-beta energy"),
 "JETS":S("Airlines","Industry ETF","Airlines",[["battered","battered"]],-1,"deep cyclical, crisis-fragile"),
 "XME":S("Metals & mining","Industry ETF","Materials",[["barrel","barrel"]],-1,"commodity cyclical"),
 "IYT":S("Transports","Industry ETF","Transport",[["bellwether","bellwether"]],-1,"cyclical bellwether"),
 # bonds / rates
 "TLT":S("20y+ Treasuries","Bond ETF","Long duration",[["binnacle","binnacle"],["backstop","backstop"]],1,"long duration, rate bet"),
 "EDV":S("Extended duration","Bond ETF","Long duration",[["binnacle","binnacle"]],1,"very long duration"),
 "IEF":S("7-10y Treasuries","Bond ETF","Duration",[["binnacle","binnacle"]],1,"intermediate duration"),
 "SHY":S("1-3y Treasuries","Bond ETF","Short duration",[["bide","bide"]],0,"near-cash"),
 "BIL":S("T-bills","Bond ETF","Cash",[["bide","bide"]],0,"cash, no risk premium"),
 "GOVT":S("US Treasuries","Bond ETF","Duration",[["binnacle","binnacle"]],1,"broad Treasury duration"),
 "AGG":S("US aggregate","Bond ETF","Core bonds",[["bands","bands"]],0,"core bond beta"),
 "BND":S("US total bond","Bond ETF","Core bonds",[["bands","bands"]],0,"core bond beta"),
 "TIP":S("TIPS","Bond ETF","Inflation",[["belt-tighteners","belt-tighteners"]],0,"real-rate / inflation"),
 "LQD":S("IG credit","Bond ETF","Credit",[["bedrock","bedrock"]],-1,"credit spread, crash-correlated"),
 "HYG":S("High-yield credit","Bond ETF","Credit",[["bedrock","bedrock"],["battered","battered"]],-1,"HY spread, equity-like tail"),
 "JNK":S("High-yield credit","Bond ETF","Credit",[["bedrock","bedrock"]],-1,"HY spread tail"),
 "BKLN":S("Leveraged loans","Bond ETF","Private credit",[["bedrock","bedrock"]],-1,"floating-rate credit, liquidity tail"),
 "EMB":S("EM debt","Bond ETF","Credit / EM",[["bazaar","bazaar"]],-1,"short-dollar carry, crash tail"),
 "MUB":S("Municipals","Bond ETF","Muni",[["borough","borough"]],0,"tax-advantaged carry"),
 "PFF":S("Preferreds","Bond ETF","Hybrids",[["bowed","bowed"]],-1,"levered credit+duration tail"),
 # real assets
 "GLD":S("Gold","Commodity ETF","Gold",[["bullion","bullion"]],1,"hard-money diversifier"),
 "IAU":S("Gold","Commodity ETF","Gold",[["bullion","bullion"]],1,"hard-money diversifier"),
 "SLV":S("Silver","Commodity ETF","Precious",[["bullion","bullion"]],-1,"higher-beta precious"),
 "GDX":S("Gold miners","Commodity ETF","Gold",[["bullion","bullion"]],-1,"1.9x-levered gold, drag"),
 "GDXJ":S("Junior gold miners","Commodity ETF","Gold",[["bullion","bullion"]],-1,"high-beta miners"),
 "DBC":S("Broad commodities","Commodity ETF","Commodity",[["barrel","barrel"],["bounty","bounty"]],0,"commodity beta"),
 "USO":S("Crude oil","Commodity ETF","Energy",[["barrel","barrel"]],-1,"contango bleed"),
 "UNG":S("Natural gas","Commodity ETF","Energy",[["bonfire","bonfire"]],-1,"heavy contango bleed"),
 "DBA":S("Agriculture","Commodity ETF","Agriculture",[["bonfire","bonfire"]],0,"ag commodity beta"),
 "URA":S("Uranium","Commodity ETF","Energy",[["barrel","barrel"]],-1,"thematic energy, high vol"),
 # real estate
 "VNQ":S("US REITs","Real-estate ETF","Real estate",[["brownstone","brownstone"]],-1,"equity+duration, not a diversifier"),
 "IYR":S("US REITs","Real-estate ETF","Real estate",[["brownstone","brownstone"]],-1,"equity+duration beta"),
 "SCHH":S("US REITs","Real-estate ETF","Real estate",[["brownstone","brownstone"]],-1,"equity+duration beta"),
 "REM":S("Mortgage REITs","Real-estate ETF","Real estate",[["brownstone","brownstone"]],-1,"-70% drawdown yield landmine"),
 "REZ":S("Residential REITs","Real-estate ETF","Real estate",[["boulevard","boulevard"]],-1,"REIT sub-sector"),
 # international
 "EFA":S("Developed ex-US","Intl ETF","Developed",[["emea","emea"]],-1,"US beta wearing a flag"),
 "VEA":S("Developed ex-US","Intl ETF","Developed",[["emea","emea"]],-1,"US beta + FX drag"),
 "EEM":S("Emerging markets","Intl ETF","EM",[["brics","brics"]],-1,"EM beta, short-dollar"),
 "VWO":S("Emerging markets","Intl ETF","EM",[["brics","brics"]],-1,"EM beta"),
 "FXI":S("China large-cap","Intl ETF","China",[["brics","brics"]],-1,"China beta, policy tail"),
 "EWJ":S("Japan","Intl ETF","Japan",[["emea","emea"]],-1,"Japan beta + FX"),
 "EWZ":S("Brazil","Intl ETF","LatAm",[["latam","latam"]],-1,"EM beta, commodity/FX tail"),
 "INDA":S("India","Intl ETF","India",[["brics","brics"]],-1,"EM growth beta"),
 "ILF":S("Latin America","Intl ETF","LatAm",[["latam","latam"]],-1,"EM beta"),
 # crypto (spot via crypto API)
 "BTC":S("Bitcoin","Crypto","Crypto",[["bitdollar","bitdollar"]],-1,"crypto beta, fat tails"),
 "ETH":S("Ethereum","Crypto","Crypto",[["bitdollar","bitdollar"],["brash","brash"]],-1,"higher-beta crypto"),
 "SOL":S("Solana","Crypto","Crypto",[["brash","brash"]],-1,"high-beta crypto"),
 "IBIT":S("Bitcoin ETF","Crypto ETF","Crypto",[["bitdollar","bitdollar"]],-1,"spot BTC"),
 "BITO":S("Bitcoin futures ETF","Crypto ETF","Crypto",[["bitdollar","bitdollar"]],-1,"BTC + roll"),
 "ETHA":S("Ethereum ETF","Crypto ETF","Crypto",[["brash","brash"]],-1,"spot ETH"),
 "COIN":S("Coinbase","Crypto equity","Crypto",[["byproduct","byproduct"]],-1,"levered crypto proxy"),
 "MSTR":S("MicroStrategy","Crypto equity","Crypto",[["byproduct","byproduct"]],-1,"levered BTC proxy, extreme tail"),
 "MARA":S("Marathon","Crypto equity","Crypto",[["byproduct","byproduct"]],-1,"BTC miner, extreme beta"),
 "RIOT":S("Riot","Crypto equity","Crypto",[["byproduct","byproduct"]],-1,"BTC miner, extreme beta"),
 # vol / liquid alts / structure / leverage
 "VIXM":S("Mid-term VIX","Volatility ETF","Long-vol",[["bleed","bleed"]],1,"convex tail hedge, bleeds"),
 "VXZ":S("Mid-term VIX","Volatility ETF","Long-vol",[["bleed","bleed"]],1,"convex tail hedge"),
 "VXX":S("Short-term VIX","Volatility ETF","Long-vol",[["bleed","bleed"]],1,"convex, heavy bleed"),
 "UVXY":S("1.5x VIX","Volatility ETF","Long-vol",[["bleed","bleed"]],1,"levered vol, severe bleed"),
 "SVXY":S("Short VIX","Volatility ETF","Short-vol",[["bravado","bravado"],["bushel","bushel"]],-1,"short-vol ruin shape"),
 "DIVO":S("Covered-call income","Income ETF","Buy-write",[["bankroll","bankroll"]],-1,"income, caps upside"),
 "JEPI":S("Equity premium income","Income ETF","Buy-write",[["bankroll","bankroll"]],-1,"income, caps upside"),
 "JEPQ":S("Nasdaq premium income","Income ETF","Buy-write",[["bankroll","bankroll"]],-1,"income on growth, caps upside"),
 "WTPI":S("Equity premium income (formerly PUTW)","Income ETF","Short-vol",[["bankroll","bankroll"],["bodega","bodega"]],-1,"sells vol, short convexity"),
 "QAI":S("HF multi-strategy","Liquid alt","Alt",[["bootstrap","bootstrap"]],0,"rentable HF beta, cash-like"),
 "DBMF":S("Managed futures","Liquid alt","Alt",[["bootstrap","bootstrap"],["boulder","boulder"]],1,"low-corr crisis diversifier"),
 "KMLM":S("Managed futures","Liquid alt","Alt",[["boulder","boulder"]],1,"trend diversifier"),
 "BALT":S("Buffered equity","Defined outcome","Structure",[["bezel","bezel"],["buckler","buckler"]],0,"symmetric beta-reduction + fee"),
 "BUFR":S("Laddered buffer","Defined outcome","Structure",[["bezel","bezel"]],0,"capped equity + fee"),
 "UPRO":S("3x S&P 500","Leveraged","Leverage",[["belligerent","belligerent"],["beaming","beaming"]],-1,"3x beta, ruin-shaped"),
 "TQQQ":S("3x Nasdaq","Leveraged","Leverage",[["belligerent","belligerent"]],-1,"3x growth, ruin-shaped"),
 "SQQQ":S("-3x Nasdaq","Leveraged","Leverage",[["bear","bear"]],-1,"inverse, structural bleed"),
}
# single stocks: (name, sector, sleeveRepo, skew, risk)
ST={
 "AAPL":("Apple","Technology","bogle",-1,"mega-cap growth"),"MSFT":("Microsoft","Technology","bogle",-1,"mega-cap growth"),
 "NVDA":("Nvidia","Technology","bogle",-1,"high-beta growth, fat tails"),"GOOGL":("Alphabet","Communication","bogle",-1,"mega-cap growth"),
 "GOOG":("Alphabet","Communication","bogle",-1,"mega-cap growth"),"AMZN":("Amazon","Discretionary","bogle",-1,"mega-cap growth"),
 "META":("Meta","Communication","bogle",-1,"mega-cap growth"),"AVGO":("Broadcom","Technology","bogle",-1,"high-beta semis"),
 "ORCL":("Oracle","Technology","bogle",-1,"large-cap tech"),"CRM":("Salesforce","Technology","bogle",-1,"growth software"),
 "ADBE":("Adobe","Technology","bogle",-1,"growth software"),"AMD":("AMD","Technology","bogle",-1,"high-beta semis"),
 "INTC":("Intel","Technology","bogle",-1,"semis, turnaround"),"CSCO":("Cisco","Technology","bogle",0,"mature tech"),
 "QCOM":("Qualcomm","Technology","bogle",-1,"semis"),"TXN":("Texas Instruments","Technology","bogle",0,"analog semis"),
 "IBM":("IBM","Technology","bogle",0,"mature tech, income"),"NOW":("ServiceNow","Technology","bogle",-1,"growth software"),
 "PLTR":("Palantir","Technology","bogle",-1,"high-beta growth, extreme multiple"),
 "NFLX":("Netflix","Communication","bogle",-1,"growth media"),"DIS":("Disney","Communication","bogle",-1,"cyclical media"),
 "TMUS":("T-Mobile","Communication","bogle",0,"telecom"),"NKE":("Nike","Discretionary","bogle",-1,"consumer cyclical"),
 "SBUX":("Starbucks","Discretionary","bogle",-1,"consumer cyclical"),"MCD":("McDonald's","Discretionary","bogle",0,"defensive consumer"),
 "HD":("Home Depot","Discretionary","brownstone",-1,"housing cyclical"),"LOW":("Lowe's","Discretionary","brownstone",-1,"housing cyclical"),
 "WMT":("Walmart","Staples","belt-tighteners",0,"defensive retail"),"COST":("Costco","Staples","belt-tighteners",0,"defensive retail, high multiple"),
 "PG":("P&G","Staples","belt-tighteners",1,"defensive staple"),"KO":("Coca-Cola","Staples","belt-tighteners",1,"defensive staple"),
 "PEP":("PepsiCo","Staples","belt-tighteners",1,"defensive staple"),"PM":("Philip Morris","Staples","belt-tighteners",0,"defensive, income"),
 "JPM":("JPMorgan","Financials","basel",-1,"bank: economy + duration"),"BAC":("Bank of America","Financials","basel",-1,"bank factor"),
 "WFC":("Wells Fargo","Financials","basel",-1,"bank factor"),"GS":("Goldman Sachs","Financials","basel",-1,"capital-markets bank"),
 "MS":("Morgan Stanley","Financials","basel",-1,"capital-markets bank"),"C":("Citigroup","Financials","basel",-1,"bank factor"),
 "BLK":("BlackRock","Financials","blackstone",-1,"asset-manager beta"),"SCHW":("Schwab","Financials","basel",-1,"broker, rate-sensitive"),
 "AXP":("Amex","Financials","basel",-1,"consumer credit"),"V":("Visa","Financials","bogle",0,"payments network"),
 "MA":("Mastercard","Financials","bogle",0,"payments network"),"BRK.B":("Berkshire","Financials","buffett",0,"quality/value conglomerate"),
 "BX":("Blackstone","Financials","blackstone",-1,"listed PE, levered pro-cyclical"),"KKR":("KKR","Financials","blackstone",-1,"listed PE"),
 "APO":("Apollo","Financials","blackstone",-1,"listed PE / credit"),
 "UNH":("UnitedHealth","Healthcare","bio",-1,"managed care"),"JNJ":("J&J","Healthcare","bio",1,"defensive large cap"),
 "LLY":("Eli Lilly","Healthcare","bio",-1,"growth pharma, high multiple"),"ABBV":("AbbVie","Healthcare","bio",0,"pharma income"),
 "MRK":("Merck","Healthcare","bio",0,"pharma"),"PFE":("Pfizer","Healthcare","bio",0,"pharma, value"),
 "TMO":("Thermo Fisher","Healthcare","bio",-1,"life-science tools"),"ABT":("Abbott","Healthcare","bio",0,"med devices"),
 "AMGN":("Amgen","Healthcare","bio",0,"biotech large cap"),"GILD":("Gilead","Healthcare","bio",0,"biotech, income"),
 "XOM":("Exxon","Energy","barrel",-1,"integrated energy"),"CVX":("Chevron","Energy","barrel",-1,"integrated energy"),
 "COP":("ConocoPhillips","Energy","barrel",-1,"E&P energy"),"SLB":("Schlumberger","Energy","barrel",-1,"oil services"),
 "OXY":("Occidental","Energy","barrel",-1,"high-beta E&P"),"CAT":("Caterpillar","Industrials","bigbrother",-1,"global cyclical"),
 "DE":("Deere","Industrials","bonfire",-1,"ag cyclical"),"BA":("Boeing","Industrials","battered",-1,"deep cyclical, idiosyncratic"),
 "GE":("GE Aerospace","Industrials","bigbrother",-1,"aerospace cyclical"),"HON":("Honeywell","Industrials","bigbrother",0,"diversified industrial"),
 "UNP":("Union Pacific","Industrials","bellwether",-1,"rail bellwether"),"UPS":("UPS","Industrials","bellwether",-1,"logistics bellwether"),
 "LMT":("Lockheed","Industrials","bulk",0,"defense, low-beta"),"RTX":("RTX","Industrials","bulk",0,"defense"),
 "TSLA":("Tesla","Discretionary","bogle",-1,"high-beta growth/EV, extreme tail"),
 "SPCX":("SpaceX","Technology","bogle",-1,"newly listed aerospace, connectivity and AI; limited trading history"),
 "F":("Ford","Discretionary","battered",-1,"auto cyclical"),
 "GM":("General Motors","Discretionary","battered",-1,"auto cyclical"),"RIVN":("Rivian","Discretionary","bogle",-1,"EV, cash-burn tail"),
 "T":("AT&T","Communication","belt-tighteners",0,"telecom income"),"VZ":("Verizon","Communication","belt-tighteners",0,"telecom income"),
}
for t,(n,sec,rep,sk,risk) in ST.items():
    U[t]=S(n,"Single stock",sec,[[rep,rep]],sk,"single-name: "+risk)

# Expand beyond the curated research set. Discovery establishes only identity
# and price eligibility; it does not infer sector, sleeve, skew, or issuer risk.
SEC_META={}
discovered={}
previous_path=os.path.join(os.path.dirname(__file__),"data.json")
if os.path.exists(previous_path):
    try:
        previous=json.load(open(previous_path))
        for t,m in previous.get("meta",{}).items():
            if m.get("classification_state")=="automated_unclassified":
                U.setdefault(t,S(m["n"],"Single stock","Unclassified",[],0,"automated market snapshot; research classification pending"))
                SEC_META[t]={"cik":m.get("cik"),"exchange":m.get("exchange"),"provider_symbol":m.get("provider_symbol",t)}
    except (OSError,ValueError,KeyError):
        pass
try:
    discovered=discover_sec_alpaca_universe(H)
    for t,m in discovered.items():
        SEC_META[t]=m
        U.setdefault(t,S(m["name"],"Single stock","Unclassified",[],0,"automated market snapshot; research classification pending"))
    print(f"discovered {len(discovered)} active SEC-mapped US equities")
except Exception as e:
    if not SEC_META:
        raise
    print(f"universe discovery failed; preserving {len(SEC_META)} prior automated symbols:",e)

EQUITIES=[t for t in U if U[t][1] not in ("Crypto",) or t in ("IBIT","BITO","ETHA","COIN","MSTR","MARA","RIOT")]
CRYPTO=["BTC","ETH","SOL"]
# The SEC file can retain former tickers. Do not mix the unit with bulk requests.
EQUITIES=[t for t in EQUITIES if t not in CRYPTO and eligible(t, END) and t != "CRACU"]
unit = discovered.get("CRACU", {})
include_unit = (eligible("CRACU", END) and unit.get("cik") == UNIT_CIK
                and unit.get("provider_symbol") == "CRACU")

def bars_eq(syms):
    out={}
    for i in range(0,len(syms),30):
        chunk=",".join(syms[i:i+30]); tok=None
        while True:
            u=f"https://data.alpaca.markets/v2/stocks/bars?symbols={urllib.parse.quote(chunk)}&timeframe=1Day&start={START}&end={END}T23:59:59Z&adjustment=all&feed=sip&asof={END}&limit=10000"+(f"&page_token={tok}" if tok else "")
            d=fetch(u)
            for s,b in d.get("bars",{}).items(): out.setdefault(s,{}).update({x["t"][:10]:x["c"] for x in b})
            tok=d.get("next_page_token")
            if not tok: break
        time.sleep(0.4); print(f"  ...{min(i+30,len(syms))}/{len(syms)}")
    return out
def bars_cx(syms):
    out={}
    sl="/USD,".join(syms)+"/USD"
    u=f"https://data.alpaca.markets/v1beta3/crypto/us/bars?symbols={urllib.parse.quote(sl)}&timeframe=1Day&start={START}&end={END}T23:59:59Z&limit=10000"
    try:
        d=fetch(u)
        for s,b in d.get("bars",{}).items(): out[s.split("/")[0]]={x["t"][:10]:x["c"] for x in b}
    except Exception as e: print("crypto pull failed:",e)
    return out

print("pulling",len(EQUITIES),"equities +",len(CRYPTO),"crypto ...")
PX=bars_eq(EQUITIES); PX.update(bars_cx(CRYPTO))
if include_unit:
    PX["CRACU"] = unit_closes(fetch, START, END)
    EQUITIES.append("CRACU")
    U["CRACU"][1] = "Acquisition unit"
PX = {t: clean(p, START, END) for t, p in PX.items()}
spd = sorted(PX["SPY"])
if len(spd) < 480 or spd[-1] != END:
    raise ValueError("Incomplete benchmark history")


def levels(t):
    prices = PX.get(t, {})
    return np.array([prices.get(d, np.nan) for d in spd], dtype=float)


def returns(p):
    return p[1:] / p[:-1] - 1


sources = {t: returns(levels(t)) for t in set().union(*BASIS.values())}
FKEYS = list(BASIS)
Fmat = np.column_stack([sources[v[0]] - (sources[v[1]] if len(v) == 2 else 0)
                       for v in BASIS.values()])
complete = np.isfinite(Fmat).all(axis=1)
if not complete[-1] or complete.mean() < 0.95:
    raise ValueError("Missing recent factor or insufficient common factor history")

def ema(x,n):
    a=2/(n+1); e=x[0]; o=[e]
    for v in x[1:]: e=a*v+(1-a)*e; o.append(e)
    return np.array(o)
def rsi(px,n=14):
    d=np.diff(px); up=np.clip(d,0,None); dn=-np.clip(d,None,0)
    ru=ema(up,n); rd=ema(dn,n); rs=ru/np.maximum(rd,1e-9); return 100-100/(1+rs[-1])
def trend_score(px):
    if len(px)<210: return 0
    e20,e50,e200=ema(px,20)[-1],ema(px,50)[-1],ema(px,200)[-1]; p=px[-1]; s=0
    s+= 1 if p>e50 else -1; s+= 1 if e50>e200 else -1
    return int(max(-2,min(2,s)))
def mom_score(px):
    if len(px)<40: return 0
    r=rsi(px); macd=ema(px,12)[-1]-ema(px,26)[-1]; sig=ema(ema(px,12)-ema(px,26),9)[-1]; s=0
    s+= 1 if r>55 else (-1 if r<45 else 0); s+= 1 if macd>sig else -1
    return int(max(-2,min(2,s)))


tickers, excluded = {}, {}
if not eligible("OMH", END):
    excluded["OMH"] = None
if not include_unit:
    excluded["CRACU"] = None
for t in sorted(set(EQUITIES + CRYPTO)):
    p = levels(t)
    r = returns(p)
    paired = np.isfinite(r) & complete
    if not np.isfinite(p[-1]) or paired.sum() < MIN_PAIRS or np.ptp(r[paired]) == 0:
        excluded[t] = max(PX.get(t, {}), default=None)
        continue
    # Same observations and same denominator for both terms of the OLS slope.
    x, y = Fmat[paired], r[paired]
    x = x - x.mean(axis=0)
    y = y - y.mean()
    cross, ss = y @ x, (x * x).sum(axis=0)
    if (ss <= 0).any():
        raise ValueError(f"Constant factor in {t} window")
    fx = dict(zip(FKEYS, map(lambda v: round(float(v), 3), cross / np.sqrt(ss * (y @ y)))))
    def trailing(n):
        return round(float(p[-1]/p[-1-n]-1), 4) if np.isfinite(p[-1-n]) else None
    # Technical indicators restart after a missing close.
    gaps = np.flatnonzero(~np.isfinite(p))
    tail = p[gaps[-1]+1:] if gaps.size else p
    tickers[t] = dict(
        px=round(float(p[-1]), 6 if p[-1] < 1 else 2), asof=END, pairs=int(paired.sum()),
        r1m=trailing(21), r3m=trailing(63), r1y=trailing(252),
        vol=round(float(np.std(r[-63:])*math.sqrt(252)), 4) if len(tail) >= 64 else None,
        dd52=round(float(p[-1]/tail[-252:].max()-1), 4) if len(tail) >= 252 else None,
        rsi=round(float(rsi(tail)), 1) if len(tail) >= 15 else None,
        trend=trend_score(tail) if len(tail) >= 210 else None,
        mom=mom_score(tail) if len(tail) >= 40 else None,
        betaSPY=round(float(cross[0]/ss[0]), 2), fx=fx)

audit(PX, tickers, spd)


def ratio_up(a, b):
    start = spd[-64]
    return 1 if PX[a][END]/PX[a][start] > PX[b][END]/PX[b][start] else -1


macro=sum([ratio_up("HYG","LQD"),ratio_up("SPY","TLT"),ratio_up("XLY","XLP"),ratio_up("IWM","SPY")])
macro=int(max(-2,min(2,round(macro/2))))

meta={}
for t in tickers:
    if t not in U: continue
    m=dict(n=U[t][0],cls=U[t][1],sector=U[t][2],sleeve=U[t][3],skew=U[t][4],risk=U[t][5])
    if t in SEC_META:
        m.update(cik=SEC_META[t].get("cik"),exchange=SEC_META[t].get("exchange"),provider_symbol=SEC_META[t].get("provider_symbol",t))
    m["classification_state"]="curated" if U[t][3] else "automated_unclassified"
    meta[t]=m
out=dict(method=METHOD, window_start=START, session_count=len(spd), excluded=excluded, asof=spd[-1], macro=macro, factors=FKEYS, meta=meta, stats=tickers,
         n=len(tickers), generated=datetime.datetime.utcnow().isoformat()+"Z",
         universe_note="Active SEC-mapped US equities with sufficient Alpaca price history, plus curated ETFs and crypto. Automated additions remain unclassified until research review.")
sample = history(PX, spd, tickers, "adjusted-closes")
validate_pair(out, sample)
analysis_json = json.dumps(out, allow_nan=False, sort_keys=True, separators=(",",":"))
save(sample)
(ROOT/"analysis/data.json").write_text(analysis_json)
print(f"wrote data.json: {len(tickers)} tickers, asof {spd[-1]}, macro {macro}")
