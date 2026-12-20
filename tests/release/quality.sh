#!/usr/bin/env bash
# Write only to a fresh private working directory. Serve its public child alone.
set -euo pipefail
: "${1:?Pass a new output directory}"
mkdir "$1"
out=$(cd "$1" && pwd)
cd "$(dirname "$0")/../.."
export PYTHONDONTWRITEBYTECODE=1
export PUBLIC_BUILD="$out/public" IMAGE_DIR="$out/images"
mkdir "$IMAGE_DIR"
python3 scripts/build_navigation.py --check
python3 scripts/build_research_registry.py --check
python3 scripts/audit_accessibility.py
python3 -m unittest discover -s tests -v
python3 scripts/build_public.py "$PUBLIC_BUILD"
python3 tests/release/inventory.py "$PUBLIC_BUILD"
for testfile in tests/*.test.mjs tests/*/*.test.mjs; do
  echo "$testfile"
  node "$testfile"
done
python3 tests/release/verify_methods.py
python3 tests/release/verify_portfolio.py "$out/allocations.json"
python3 tests/release/verify_correlation.py "$out/correlation.json"
python3 tests/release/verify_capstone.py "$out/capstone.json"
python3 tests/release/verify_validation.py "$out/validation.json"
node tests/release/collect.mjs "$out"
python3 tests/release/verify_positions.py "$out"
reference() {
  node tests/block_validation/observe.cjs "$out/reference.json"
  python3 tests/block_validation/validate.py --browser "$out/reference.json" --output "$out/verified.json"
  python3 tests/block_validation/negative_controls.py "$out/reference.json"
}
research() {
  BLOCK_RESEARCH=1 node tests/block_validation/observe.cjs "$out/research.json"
  python3 tests/phase2/verify.py --browser "$out/research.json" --report "$out/results.json"
  python3 tests/phase2/faults.py "$out/research.json"
}
journeys() {
  node tests/phase2/transfer.cjs
  node tests/release/interactions.cjs
  node tests/release/positions.cjs
  node tests/release/guides.cjs
  node tests/release/market.cjs
  node tests/release/blind.cjs
  node tests/release/portfolio.cjs
  node tests/release/capstone.cjs
  node tests/release/labs.cjs
  python3 tests/release/verify_labs.py "$out/labs-${TEST_ENGINE:-chromium}-readings.json" "$out/labs.json"
  node tests/review/browser.cjs
}
reference >"$out/reference.log" 2>&1 & a=$!
research >"$out/research.log" 2>&1 & b=$!
journeys >"$out/journeys.log" 2>&1 & c=$!
node tests/release/browser.cjs "$PUBLIC_BUILD" "$out/browser.json" >"$out/browser.log" 2>&1 & d=$!
failed=0
for job in "$a" "$b" "$c" "$d"; do
  wait "$job" || failed=1
done
cat "$out"/{reference,research,journeys,browser}.log
if ((failed)); then exit 1; fi
python3 tests/release/inventory.py "$PUBLIC_BUILD"
python3 scripts/pages_archive.py "$PUBLIC_BUILD" "$out/artifact.tar"
echo "All local release checks passed"
