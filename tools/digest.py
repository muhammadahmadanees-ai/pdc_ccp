#!/usr/bin/env python3
"""digest.py out.txt -- compact checksum for SmogCast results: every value
rounded to 8 significant digits, hashed with SHA-256, plus prob_sum. Two machines
whose files agree to 8 digits print the same fingerprint (used to show that the
laptop build reproduces the verified workspace build without copying the 0.8 MB
reference files to the laptop)."""
import hashlib, sys
h = hashlib.sha256(); prob = None; rows = 0
for line in open(sys.argv[1]):
    f = line.split()
    if not f: continue
    if f[0] == '#': prob = f[2]; continue
    rows += 1
    h.update((' '.join(f[:2] + [f'{float(x):.7e}' for x in f[2:21]] + f[21:]) + '\n').encode())
print(f"rows {rows} prob_sum {prob} sha256-8digits {h.hexdigest()[:16]}")
