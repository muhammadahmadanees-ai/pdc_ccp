#!/bin/bash
# File:    run_baseline.sh
# Purpose: Phase 1 measurement methodology (A1.3), one command:
#          build, record the machine, run the reference tests, then time
#          every configuration R times and report the minimum and median.
# Usage:   ./scripts/run_baseline.sh [R]        (default R = 5)
# Output:  logs/machine.txt, logs/*.txt (raw output), results/timings.csv
set -e
R=${1:-5}
cd "$(dirname "$0")/.."
mkdir -p bin logs results
CFLAGS="-O2 -Wall -std=c11"
gcc $CFLAGS -o bin/smog_serial src/smog_serial.c -lm
gcc $CFLAGS -o bin/bw_triad tools/bw_triad.c

{ echo "date: $(date)"; lscpu | grep -E 'Model name|Socket|Core|Thread|L1d|L2|L3|NUMA'
  echo "logical CPUs: $(nproc)"; free -h | head -2; gcc --version | head -1
  echo "flags: $CFLAGS -lm"; uname -sr; } > logs/machine.txt
cat logs/machine.txt

# 1. Check both reference cases before collecting timings
./bin/smog_serial 120 32 logs/mine_S.txt > logs/verify_S_run.txt
python3 tools/compare.py reference/ref_S_n120_M32.txt logs/mine_S.txt | tee logs/verify_S.txt
./bin/smog_serial 480 4 logs/mine_M.txt > logs/verify_M_run.txt
python3 tools/compare.py reference/ref_M_n480_M4.txt logs/mine_M.txt | tee logs/verify_M.txt

# 2. Memory bandwidth roof of one core (STREAM triad, 3 x 160 MB)
./bin/bw_triad 20000000 10 | tee logs/bw_triad.txt

# 3. Time each configuration R times (stdout only; the forecast file is discarded)
echo "label,n,members,hours,steps,T_total,T_stencil,T_host,T_stats,updates_per_s" > results/timings.csv
run() {   # label n M [extra]
  for r in $(seq 1 "$R"); do
    ./bin/smog_serial $2 $3 /dev/null $4 | tee -a logs/time_$1.txt | grep '^CSV' | sed "s/^CSV,serial/$1/" >> results/timings.csv
  done
}
run S  120 32
run M  480 4
run L1 1200 1 hours=6
run XL1 2400 1 hours=1

# 4. Minimum and median per label
python3 - <<'PY'
import csv, statistics as st
rows = list(csv.DictReader(open('results/timings.csv')))
out = open('results/summary.csv', 'w')
out.write("label,n,members,hours,runs,min_T_total,median_T_total,min_T_stencil,min_T_host,min_T_stats,best_updates_per_s\n")
for lab in dict.fromkeys(r['label'] for r in rows):
    g = [r for r in rows if r['label'] == lab]
    tt = [float(r['T_total']) for r in g]
    best = min(g, key=lambda r: float(r['T_total']))
    out.write(f"{lab},{best['n']},{best['members']},{best['hours']},{len(g)},{min(tt):.4f},{st.median(tt):.4f},"
              f"{float(best['T_stencil']):.4f},{float(best['T_host']):.4f},{float(best['T_stats']):.4f},"
              f"{max(float(r['updates_per_s']) for r in g):.4e}\n")
out.close()
print(open('results/summary.csv').read())
PY
