import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {openStore,Refusal} from './store.mjs';

const resources=new Map([['/',['index.html','text/html']],['/desk.mjs',['desk.mjs','text/javascript']],['/style.css',['style.css','text/css']]]);
export async function serve(directory,port=0){
 const store=openStore(directory);
 const server=createServer({requestTimeout:8000,headersTimeout:5000,maxHeaderSize:8192},async(req,res)=>{
  const send=(code,payload,type='application/json')=>{
   res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"});
   res.end(type==='application/json'?JSON.stringify(payload):payload);
  };
  try{
   const host='127.0.0.1:'+server.address().port;
   if(req.headers.host!==host||(req.headers.origin&&req.headers.origin!=='http://'+host))throw new Refusal('Only the local workspace origin is allowed.');
   if(req.method==='GET'&&resources.has(req.url)){
    const [name,mime]=resources.get(req.url);
    return send(200,readFileSync(new URL('./'+name,import.meta.url)),mime);
   }
   if(req.method==='GET'&&req.url==='/api/local-desk')return send(200,{service:'bb-local-desk/1'});
   if(req.method==='GET'&&req.url==='/review.pub')return send(200,store.publicKey,'text/plain');
   if(req.method!=='POST'||req.url!=='/api/review')throw new Refusal('Unknown route.',404);
   if(req.headers['content-type']!=='application/json')throw new Refusal('Send JSON only.',415);
   const key=/^Bearer ([a-zA-Z0-9_-]{43})$/.exec(req.headers.authorization||'')?.[1]||'';
   const chunks=[];let size=0;
   for await(const chunk of req){
    if((size+=chunk.length)>8192)throw new Refusal('Request too large. Only bounded settings are accepted.',413);
    chunks.push(chunk);
   }
   let body;
   try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new Refusal('Could not read JSON.',400);}
   send(200,store.handle(key,body));
  }catch(e){send(e instanceof Refusal?e.status:500,{error:e instanceof Refusal?e.message:'Local service error. No approval was issued.'});}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok);});
 const timer=setInterval(()=>{try{store.sweep();}catch{console.error('Retention check failed. Inspect local storage.');}},15000);
 timer.unref();
 return {url:'http://127.0.0.1:'+server.address().port+'/',close:()=>new Promise(resolve=>{
  clearInterval(timer);server.close(()=>{store.close();resolve();});server.closeIdleConnections();
 })};
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
 const directory=resolve(process.argv[2]||join(homedir(),'.local','share','blaque-baux','review'));
 const app=await serve(directory,Number(process.argv[3]||0));
 console.log('Local review desk',app.url);
 console.log('Private role files are in',directory);
 console.log('Choose Elm-analyst.txt to start. Use separate risk and operations files for those roles.');
 console.log('Illustrative rights end after 60 minutes and review records expire after 120 minutes. Ctrl+C stops this service.');
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{await app.close();process.exit(0);});
}
