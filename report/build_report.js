// Builds the CCP-1 SmogCast Phase 1 report (Word). Run: node build_report.js
const fs = require('fs');
const { ExternalHyperlink, Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun,
  AlignmentType, WidthType, ShadingType, BorderStyle, HeadingLevel, LevelFormat,
  Footer, PageNumber, PageBreak, TableOfContents } = require('docx');

const FONT = 'Calibri';
const W = 9638; // A4 text width at 2 cm margins (DXA)
const border = { style: BorderStyle.SINGLE, size: 4, color: 'A0AEC0' };
const borders = { top: border, bottom: border, left: border, right: border };

function runs(text, opts = {}) {
  // **bold** and `code` markup inside a string
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...opts }));
    const t = m[0];
    if (t.startsWith('**')) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...opts }));
    else out.push(new TextRun({ text: t.slice(1, -1), font: 'Consolas', size: (opts.size || 21) - 2 }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...opts }));
  return out;
}
const P = (text, o = {}) => new Paragraph({ children: runs(text, o.run || {}), spacing: { after: 120 }, alignment: o.align, ...o.para });
const H1 = t => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const H2 = t => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const B = t => new Paragraph({ numbering: { reference: 'bul', level: 0 }, children: runs(t), spacing: { after: 60 } });
const N = t => new Paragraph({ numbering: { reference: 'num', level: 0 }, children: runs(t), spacing: { after: 60 } });
const CODE = lines => lines.map((l, i) => new Paragraph({
  children: [new TextRun({ text: l || ' ', font: 'Consolas', size: 17 })],
  shading: { fill: 'F2F4F7', type: ShadingType.CLEAR, color: 'auto' },
  spacing: { after: i === lines.length - 1 ? 140 : 0 }, indent: { left: 200 } }));
const CAP = t => new Paragraph({ children: [new TextRun({ text: t, italics: true, size: 18, color: '4A5568' })], spacing: { before: 60, after: 160 } });

function table(header, rows, widths, opts = {}) {
  const total = widths.reduce((a, b) => a + b, 0);
  const mk = (cells, isHead) => new TableRow({
    tableHeader: isHead,
    children: cells.map((c, i) => new TableCell({
      borders, width: { size: widths[i], type: WidthType.DXA },
      shading: isHead ? { fill: '2C5282', type: ShadingType.CLEAR, color: 'auto' } : undefined,
      margins: { top: 50, bottom: 50, left: 90, right: 90 },
      children: String(c).split('\n').map(line => new Paragraph({
        children: runs(line, isHead ? { bold: true, color: 'FFFFFF', size: 18 } : { size: 18 }),
        alignment: (!isHead && opts.right && opts.right.includes(i)) ? AlignmentType.RIGHT : AlignmentType.LEFT })),
    })),
  });
  return new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: widths,
    rows: [mk(header, true), ...rows.map(r => mk(r, false))] });
}
const gap = () => new Paragraph({ children: [], spacing: { after: 60 } });

const img = fs.readFileSync(__dirname + '/fig_time.png');

const body = [];
const add = (...xs) => xs.forEach(x => Array.isArray(x) ? body.push(...x) : body.push(x));

// ---------- Title block ----------
add(new Paragraph({ children: [new TextRun({ text: 'CC425 / CS4172 Parallel and Distributed Computing, Fall 2026', size: 22, color: '4A5568' })], spacing: { after: 60 } }));
add(new Paragraph({ children: [new TextRun({ text: 'CCP-1 SmogCast', bold: true, size: 44, color: '1A365D' })], spacing: { after: 0 } }));
add(new Paragraph({ children: [new TextRun({ text: 'Phase 1: Analyze and Baseline (A1.1 to A1.4)', size: 30, color: '2C5282' })], spacing: { after: 160 } }));
add(P('Section: V15    Instructor: Dua Mahmood    Due date: 18 December 2026'));
add(table(['Student name', 'Roll number'], [["Muhammad Ahmad Anees", "F2023266223"], ["Saba Yaseen", "F2023266411"], ["Hareem Fatima", "F2023266767"], ["Abdul Wadood", "F2023266623"], ["Muhammad Umar Tariq", "F2023366608"]], [5900, 3738]));
add(new Paragraph({ spacing: { before: 160, after: 60 }, children: [new TextRun({ text: 'GitHub repository for code, scripts, logs and data: ', bold: true }), new ExternalHyperlink({ link: 'https://github.com/muhammadahmadanees-ai/pdc_ccp', children: [new TextRun({ text: 'https://github.com/muhammadahmadanees-ai/pdc_ccp', style: 'Hyperlink', color: '2B6CB0', underline: {} })] })] }));
add(P('Clone the repository and run bash scripts/run_baseline.sh from the project root to build the program, check the reference outputs and repeat the benchmarks.'));
add(gap());
add(new Paragraph({ shading: { fill: 'EBF8FF', type: ShadingType.CLEAR, color: 'auto' }, spacing: { before: 120, after: 120 },
  border: { left: { style: BorderStyle.SINGLE, size: 18, color: '2B6CB0', space: 8 } },
  children: runs('**Key findings.** Our serial baseline (`src/smog_serial.c`) passes the instructor\'s reference test on both tiers: `compare.py` prints RESULT: PASS for S (n = 120, 32 members, prob_sum 212270) and M (n = 480, 4 members, prob_sum 468429), and every printed value is identical, digit for digit, to the reference files. On one Xeon core the S run takes 3.11 s and the M run 19.8 s (minimum of 5). A three term cost model calibrated on tier S predicts M within 0.8% and L within 0.9%; it underpredicts XL by 17%, which we trace to row reuse leaving the L1 cache. The model says L with 32 members already fits the 60 minute window on one core (45 min) but XL with 32 members needs about 8.9 h serially, so XL needs a speedup of at least 9 and the platform choice is the real decision for Phase 3.') }));

add(new Paragraph({ children: [new PageBreak()] }));

// ---------- A1.1 ----------
add(H1('1. A1.1 Problem formulation'));
add(P('Wind data arrives at 6:00 pm. Officials need an hour to review the forecast before its 8:00 pm release. That leaves 60 minutes to run the simulation, process the results and write the files. According to the handout, XL with 32 members cannot meet R1, R2, R3 and R6 together. We therefore define a test for each requirement and identify the assumptions behind it.'));
add(H2('1.1 Who uses the forecast and what they need'));
add(table(['Stakeholder', 'What they need from SmogCast', 'Measurable form', 'Conflicts with'], [
  ['Air quality cell (client)', 'A timely, defensible advisory with stated uncertainty', 'Advisory files ready by 7:00 pm; every probability shown with its member count M', 'Computing centre (node hours), Education Dept (wants a plain yes or no)'],
  ['School Education Department', 'Yes or no per district by 8 pm; few false alarms', '9 district decisions per day; false alarm rate tracked against later observations', 'Health department, which prefers caution'],
  ['Hospitals and health department', 'Early warning, hotspots near clinics and schools', 'Top 20 hotspot cells at 100 m or finer near schools', 'Coarse grids that blur hotspots; computing budget'],
  ['Citizens (public app)', 'Simple, honest maps; never a false all clear', '1 km exceedance probability map; borderline cells never shown as safe', 'Officials who want one number'],
  ['Industry, brick kilns, traffic police', 'Emission curbs only when evidence supports them', 'Curbs only for districts whose exceedance probability passes the agreed level', 'Precautionary closures'],
  ['University computing centre', 'Stay within fair share; GPU for 30 minutes only', 'Node hours per run below the cap; GPU busy time at most 1800 s', 'Every request for more resolution or members'],
], [1900, 2500, 2800, 2438]));
add(gap());
add(H2('1.2 How we check each requirement'));
add(table(['Req.', 'Handout wording (short)', 'Our measurable acceptance criterion', 'How we will test it'], [
  ['R1 Timeliness', '48 h product within 60 min, I/O included', 'End to end wall clock T_total at most 3240 s (90% of 3600 s, leaving 6 min margin for queueing and file copy)', 'T_total measured from program start to output closed, minimum and median of 5 runs on the course platform'],
  ['R2 Resolution', '100 m or finer near schools; 250 m for districts', 'Cells within the urban core (radius 20 km of the centre, assumption A3) at dx at most 100 m; district statistics from dx at most 250 m', 'Grid spacing recorded in every output; nested run compared with full grid run (A3)'],
  ['R3 Uncertainty', 'At least 16 members', 'M at least 16; probability reported in steps of 1/M (6.25% for 16, 3.1% for 32)', 'Same district decisions from 16 and 32 members on tiers S and M (A2)'],
  ['R4 Correctness', 'Match serial within a justified tolerance; threshold flips handled', 'Means, maxima, exposure within relative 1e-9 of the serial baseline; exceedance counts within the borderline count; prob_sum exact', '`compare.py` against our serial output for every thread and process count'],
  ['R5 Outputs', 'Hourly district stats, exposure, top 20 hotspots, 1 km probability map', 'Lines in the reference format, a top 20 list per hour, a 120 x 120 probability map', 'File checks in the test suite (Phase 2)'],
  ['R6 Resources', 'Node hour cap; GPU 30 min', 'GPU kernel plus transfer time at most 1800 s; node hours at most the cap (assumption A5)', 'Timers around device work; nodes x hours logged per run'],
  ['R7 Communication', 'Two page brief officials can act on', 'Two pages, per district yes or no with its probability and member count, borderline cases named', 'Review by a non team reader in Phase 3'],
], [1250, 2150, 3400, 2838]));
add(gap());
add(H2('1.3 Assumptions to test'));
add(table(['#', 'Assumption', 'Why we think it is reasonable', 'Sensitivity test'], [
  ['A1', 'Accuracy target: the advisory is only as accurate as its district decisions. We require the same 9 school decisions when the run is repeated with a different valid build (rounding only).', 'Rounding changes values by about 1e-13 relative; a decision should never depend on that.', 'Rerun with fused multiply add on and off; decisions must not change. Count borderline cells (|C - tau| < 1e-6).'],
  ['A2', '16 members are enough for district decisions; 32 are used only if they change a decision.', 'Sampling error of a probability is at most 0.5/sqrt(M): 0.125 for 16, 0.088 for 32.', 'Compare district exceedance probabilities from 16 and 32 members on S and M.'],
  ['A3', 'A nested design is acceptable: 100 m (L) only over a 40 km x 40 km urban core, 250 m (M) elsewhere.', 'R2 asks for 100 m only near schools; the core holds the population peak (weight 21 at the centre).', 'Compare district means and maxima of the core from the full L grid and from the nest.'],
  ['A4', 'Borderline cells count as exceeding in the public advisory (precautionary), and are listed separately.', 'Citizens need no false all clear (stakeholder table).', 'Report how many decisions would change if borderline cells were not counted.'],
  ['A5', 'Node hour cap: one CPU node for the 60 minute window, or 30 minutes of one GPU.', 'The handout gives no number; the spec\'s platform details are still blank.', 'Redo the decision table in Phase 3 for 2 and 4 nodes.'],
  ['A6', 'Timings from our machines stand in for the course platform until the instructor names it.', 'The spec allows laptop timings as extra data, labelled with the machine.', 'Rerun `scripts/run_baseline.sh` on the course platform; the model constants are the only numbers that change.'],
], [500, 3000, 3000, 3138]));
add(gap());
add(H2('1.4 Choosing a grid size and ensemble'));
add(P('We compare four grid sizes (S, M, L and XL), two ensemble sizes (16 and 32) and five execution options (serial, OpenMP, MPI, CUDA or a combination). The model in Section 4 uses one Xeon core as the baseline. A required speedup above 1 means that configuration needs parallel execution to meet R1. Phase 3 will justify the final choice.'));
add(table(['Tier', 'dx', 'One member, one core', '16 members', '32 members', 'Speedup needed for 32 in 3240 s'], [
  ['S', '1 km', '0.10 s', '1.6 s', '3.2 s', 'none'],
  ['M', '250 m', '5.0 s', '1.3 min', '2.7 min', 'none'],
  ['L', '100 m', '85 s', '22.7 min', '45.4 min', 'none (0.84), but little margin'],
  ['XL', '50 m', '1000 s', '4.4 h', '8.9 h', 'at least 9.9'],
], [700, 800, 1900, 1700, 1700, 2838], { right: [2, 3, 4] }));
add(CAP('Table 1. Serial time of each configuration from the calibrated model (Section 4.4), Xeon core, gcc -O2.'));

// ---------- A1.2 ----------
add(H1('2. A1.2 Dependence analysis and decomposition design'));
add(H2('2.1 How a time step works'));
add(P('Each step updates every interior cell from its four neighbours and itself (a 5 point stencil, Lecture 5), with first order upwind advection, diffusion, decay and the source:'));
add(CODE([
  'D  = K (C[i+1,j] + C[i-1,j] + C[i,j+1] + C[i,j-1] - 4 C[i,j]) / dx^2',
  'Ax = u > 0 ? u (C[i,j] - C[i-1,j]) / dx : u (C[i+1,j] - C[i,j]) / dx',
  'Ay = v > 0 ? v (C[i,j] - C[i,j-1]) / dx : v (C[i,j+1] - C[i,j]) / dx',
  'C_new[i,j] = C[i,j] + dt (D - Ax - Ay - lambda C[i,j] + S[i,j])',
]));
add(P('For each ensemble member m (0 to M-1), the program processes hours h (0 to 47). Each hour contains steps_per_hour time steps s. At each step the code visits rows j and columns i. Hourly tasks include filling S, setting the ghost ring, calculating statistics and tracking the 48-hour peak.'));
add(H2('2.2 Which loops can run in parallel?'));
add(P('Rule (Textbook section 5.5.3, Lecture 2): look only at locations that are written. A loop carried dependence exists when a location written in one iteration is read or written in another.'));
add(table(['Loop / statement', 'Written', 'Read or written by another iteration?', 'Parallel?'], [
  ['Sweep over (i, j): `C_new[i,j] = f(C)`', 'C_new[i,j]', 'No. C is only read; each C_new[i,j] has one writer (double buffering)', 'Yes: a map over cells'],
  ['Same sweep done in place: `C[i,j] = f(C)`', 'C[i,j]', 'Yes. Read later by (i+1, j) and (i, j+1) as their W and S neighbours', 'No (flow dependence)'],
  ['Step loop s', 'C, C_new (swap)', 'Yes. Step k+1 reads all of step k', 'No: a sequence (barrier per step)'],
  ['Hour loop h', 'S, ghosts, stats, peak', 'Yes. Hour h+1 starts from hour h\'s field', 'No: a sequence'],
  ['Member loop m', 'Own C, C_new, peak; exc[k]++', 'Fields: no, each member is independent. exc[k]: yes, a sum over members', 'Yes: an ensemble map plus a reduction on exc'],
  ['fill_source over cells', 'S[i,j]', 'No', 'Yes: a map'],
  ['accum_stats: dsum[d], expo, exc', 'dsum[d], expo, exc[0..1], border[0..1]', 'Yes, but by + (associative)', 'Yes, as a reduction (array reduction for dsum)'],
  ['accum_stats: dmax[d]', 'dmax[d]', 'Yes, but by max (exact)', 'Yes, reduction(max) per district'],
  ['Peak update per cell', 'peak[i,j]', 'No', 'Yes: a map'],
  ['write_stats', 'file, static cache', 'Yes: static variables and one file', 'No: one thread or rank only'],
], [2700, 1600, 3500, 1838]));
add(gap());
add(P('**In-place update test.** We ran the same program with the sweep done in place (`./smog_serial 120 32 out.txt inplace`), which is the in place Gauss Seidel order of Lecture 5. It fails the reference test at once: 29,020 values outside tolerance, 2,861 exceedance counts wrong starting at member 0, hour 1, worst relative error 2.65 (265%), and prob_sum 212032 instead of 212270. With double buffering the same code passes. The in place sweep was also 3.6 times slower (7.6 s against 2.1 s), because the compiler must assume C and C_new may overlap and cannot vectorize the loop: one more reason to keep two grids.'));
add(P('**Ghost ring and halo width.** The 5 point stencil reads one cell in each direction, and we exchange (or reset) data before every step, so the halo is one cell wide. The four corners are never read. Because the update never writes the ghost ring and the grids swap every step, the ghost values must be set in both grids every hour (Lecture 5, "boundary in both grids"; the spec says the same). Only the first and last row blocks own a real south or north boundary.'));
add(P('**Floating point.** The sweep does the same operations per cell in any order, so a parallel sweep is bit identical to the serial one (like Jacobi in Lab 1 E6). The district sums and the exposure are + reductions and will change in the last digits when the grouping changes with p (Lecture 3, "floating point addition is not associative"); max and the integer counts are exact. This is why R4 uses a relative tolerance for sums and exact checks for counts and prob_sum.'));
add(H2('2.3 Foster\'s four steps for SmogCast'));
add(table(['Step', 'Decision for SmogCast'], [
  ['1 Partitioning', 'Finest tasks: (a) update of cell (i, j) at step k for member m; (b) per hour, the source value of each cell; (c) per hour, each cell\'s contribution to the statistics and to its peak; (d) per member, each cell\'s exceedance flag. Members are independent of each other.'],
  ['2 Communication', 'Task (a) needs C at its 4 neighbours from step k-1: local, nearest neighbour, every step. Task (c) is a global reduction once per hour: 9 sums, 9 maxima, 1 exposure, 4 counts (23 numbers). Task (d) is a sum over members once per run. Between members: none.'],
  ['3 Agglomeration', 'Group cells into blocks of whole rows (rows are contiguous in memory, so a row block keeps the inner i loop unit stride and makes each halo one contiguous row). Group all steps of an hour together for the per hour work. Alternatively group whole members (ensemble).'],
  ['4 Mapping', 'One block of rows per thread or rank, balanced with the Lecture 1 rule q = n / p, r = n % p (blocks differ by at most one row), static schedule because every row costs the same. Members mapped round robin when the ensemble is distributed.'],
], [2000, 7638]));
add(gap());
add(H2('2.4 Parallel designs and estimated costs'));
add(P('We estimated these constants from the timings (Section 4): about 3.7 ns per cell update on one core, 36.5 ns per cell per hour for the source and ghosts, and 11.8 ns per cell per hour for the statistics.'));
add(table(['Platform', 'Strategy', 'Granularity', 'Communication / synchronization estimate'], [
  ['OpenMP (shared memory)', 'Row parallel sweep: `#pragma omp parallel for default(none)` over j, schedule(static), C and C_new shared, swap by one thread. One team for all steps of an hour (Lecture 5 version 2) to avoid a fork and join per step. Hourly statistics with `reduction(+: dsum[:9], expo, ...)` and `reduction(max: dmax[:9])`. fill_source and the peak update are maps over rows. write_stats stays outside the parallel region.', 'n/p rows per thread. M: 480/8 = 60 rows, about 0.1 ms of work per step. S: 15 rows, about 7 us per step.', 'One barrier per step (implicit, end of for). Barrier cost of a few us is under 3% for M and above but 30% or more for S at p = 8, so S should use one team or the ensemble map instead.'],
  ['MPI (distributed memory)', 'Block of rows per rank, halo of one row exchanged with `MPI_Sendrecv` before every step (no deadlock, contiguous rows need no derived type). Edge ranks call set_ghosts with has_south / has_north. Each hour `MPI_Reduce` to rank 0: one SUM call (dsum, expo, counts) and one MAX call (dmax). Rank 0 writes the file. Alternative for S and M: distribute whole members over ranks and reduce exc once at the end.', 'XL, p = 16: 150 rows, 1.6 ms of compute per step.', 'Per step per rank: 2 messages of (n+2) x 8 B = 19 KB on XL. At 1 to 2 us latency and 10 GB/s this is about 4 to 6 us, under 0.5% of 1.6 ms. S, p = 8: 2 KB halos versus 7 us of compute, so 30% or more overhead: decline domain decomposition for S.'],
  ['CUDA (GPU)', 'One thread per interior cell in a 2D grid of 16 x 16 blocks, fields kept on the device for the whole run, pointer swap on the host, a small kernel for the ghost ring. S computed once per hour and copied in (46 MB on XL, about 1 ms over PCIe). Hourly statistics reduced in shared memory per block, then atomics or a second pass; 23 numbers copied back per hour.', '5.76 million threads per step on XL.', 'One kernel launch per step (about 5 us) versus about 150 us of memory bound work per XL step: small. The real risk is host work: refilling S on one CPU core for every member costs 323 s on XL x 32, more than the kernels. S depends on the hour only, so it must be computed once per hour and shared by all members.'],
], [1500, 3500, 1900, 2738]));
add(gap());
add(H2('2.5 Why we ruled out other designs'));
add(B('**In place update (Gauss Seidel) or red black ordering.** In place has a flow dependence and fails the reference test (Section 2.2). Red black is parallel but is a different algorithm (Lecture 5), so it cannot match the reference either.'));
add(B('**critical or atomic for the hourly statistics.** Correct, but every cell would wait for one lock or one cache line (Lecture 3 versions A and B, Lab 1 E3). Reductions do the same job with private copies.'));
add(B('**schedule(static, 1) or dynamic for the sweep.** Every row costs the same, so dynamic only adds overhead; cyclic rows break the reuse of the three rows j-1, j, j+1 in cache (Lecture 5, locality in a sweep).'));
add(B('**2D blocks for MPI, for now.** They send less halo data only when p is large; they need a column datatype (`MPI_Type_vector`) and four messages per step instead of two. At our predicted p (up to 16) the halo is under 0.5% of the step, so 1D row blocks are simpler and enough. We will revisit this if Phase 2 measurements show otherwise.'));
add(B('**Ensemble only (no domain decomposition) for XL.** It needs M x 4 fields of 46 MB (5.9 GB for 32 members) and gives at most M way parallelism; it also cannot use a GPU well. We keep it for S and M, where it is the best choice.'));

// ---------- A1.3 ----------
add(H1('3. A1.3 Verified serial baseline and measurement methodology'));
add(H2('3.1 Running the serial forecast'));
add(P('`src/smog_serial.c` (about 170 lines) includes `smog_common.h` unchanged and supplies the time loop, the stencil, the double buffering and the 48 hour peak, following the spec step by step: both grids and the ghost ring start at 40 ug/m3 and the peak at 0; each hour it calls wind, fill_source and set_ghosts on both grids, takes steps_per_hour steps swapping pointers, writes the statistics with label h + 1 through accum_stats and write_stats, then updates the peak from the end of hour field; after hour 48 it counts cells whose peak exceeds 250, and after the last member it writes `# prob_sum N`. dx, dt and the step count come from make_grid. The layout is the spec\'s `C[j*(n+2)+i]` (row j = y, column i = x), the same as the lectures\' u[row][col].'));
add(H2('3.2 Comparison with reference outputs'));
add(table(['Tier', 'Command', 'Rows', 'prob_sum (ours / reference)', 'Worst relative error', 'Result'], [
  ['S', '`smog_serial 120 32 mine_S.txt`', '1536 / 1536', '212270 / 212270', '0 (identical)', 'PASS'],
  ['M', '`smog_serial 480 4 mine_M.txt`', '192 / 192', '468429 / 468429', '0 (identical)', 'PASS'],
  ['S, in place (deliberately wrong)', '`... inplace`', '1536 / 1536', '212032 / 212270', '2.65', 'FAIL (expected)'],
], [1500, 2500, 1100, 1800, 1500, 1238]));
add(CAP('Table 2. compare.py v1.1 with its default rtol 1e-9. Our S and M files are identical to the reference in every printed digit (checked with diff), so the worst error is exactly 0.'));
add(P('**Laptop verification.** On the team laptop (Intel Core Ultra 7 155H, gcc 11.4) the same source gives the same fingerprint (every value rounded to 8 digits and hashed, `tools/digest.py`) as the reference files: 9b9e9a08cb1cf712 for S and 4f8ee371ba744a4c for M, with the same prob_sum values.'));
add(H2('3.3 How we measured runtime'));
add(table(['Item', 'What we fixed'], [
  ['Timed region', 'Whole run from the start of the member loop to the output file closed (R1 counts input and output). Inside it, three separate timers: stencil steps, per hour host work (initial fields, wind, fill_source, set_ghosts on both grids), and statistics plus output (accum_stats, write_stats, peak update).'],
  ['Timer and resolution', '`clock_gettime(CLOCK_MONOTONIC)`, wall clock (Lecture 1, Timing 1); resolution reported by `clock_getres`: 1 ns on both machines. The shortest timed run is 3 s, so resolution is not a concern.'],
  ['Repetitions', '5 runs per configuration; we report the minimum, with the median beside it (Lecture 1, Timing 3; Lab 1 section 2.8).'],
  ['Build', 'gcc 13.3.0 (workspace) and gcc 11.4.0 (laptop), `-O2 -Wall -std=c11 -lm`, no `-march=native`, so no FMA contraction (Lab 1 section 1.7). The same flags for every run.'],
  ['Threads / processes', '1 (serial baseline). One process per machine, nothing else running.'],
  ['Machines', 'Workspace: Intel Xeon @ 2.10 GHz, 2 cores, 48 KB L1d and 2 MB L2 per core, 260 MB L3, 7.8 GB RAM, Linux 6.18. Laptop (extra data): Intel Core Ultra 7 155H in a 4 vCPU Linux VM, 24 MB L3, 3.8 GB RAM. The course platform is not yet named in the spec (assumption A6).'],
  ['Large tiers', 'L and XL full runs take 85 s and 17 min per member, so for the model we time L for 6 hours and XL for 1 hour of one member (`hours=K` option). Per step work is the same every hour, so this scales linearly.'],
  ['One command', '`bash scripts/run_baseline.sh 5` builds, records the machine, runs both reference tests, measures one core bandwidth (STREAM triad) and writes `results/timings.csv` and `results/summary.csv`.'],
], [2000, 7638]));

// ---------- A1.4 ----------
add(H1('4. A1.4 Serial performance and cost model'));
add(H2('4.1 Timings'));
add(table(['Run', 'Workspace min (median), s', 'Stencil', 'Host work', 'Stats + output', 'Updates/s (best)', 'Laptop min (median), s'], [
  ['S, 32 members', '3.114 (3.191)', '2.046', '0.808', '0.260', '2.70e8', '3.666 (3.716)'],
  ['M, 4 members', '19.82 (20.73)', '17.71', '1.596', '0.515', '2.72e8', '23.40 (24.81)'],
  ['L, 1 member, 6 h', '10.74 (11.44)', '10.30', '0.335', '0.109', '2.69e8', '13.52 (15.81)'],
  ['XL, 1 member, 1 h', '20.96 (21.34)', '20.55', '0.273', '0.117', '2.24e8', '29.73 (38.75)'],
], [1700, 1700, 1000, 1000, 1150, 1300, 1788], { right: [1, 2, 3, 4, 5, 6] }));
add(CAP('Table 3. 5 runs each, gcc -O2. Columns 3 to 5 are the components of the minimum run (workspace). The laptop slowed during the session (the same M run took 35.9 s at the end), probably heat or the VM sharing the CPU, which is exactly why we report the minimum of several runs and do official timings on a dedicated machine.'));
add(new Paragraph({ children: [new ImageRun({ type: 'png', data: img, transformation: { width: 620, height: 236 } })], alignment: AlignmentType.CENTER }));
add(CAP('Figure 1. Left: share of serial time per component (measured, workspace). Right: modelled serial time for 16 and 32 members on one core against the 60 minute window (log scale).'));
add(H2('4.2 Profile'));
add(P('gprof on a `-O2 -pg -fno-inline` build (logs/profile) confirms where the time goes. On S: Step 63%, the generator (emission and population with their exp and sin calls) about 20%, the district lookup 5%. On M: Step 89%, emission and its exp and sin about 8%. The hot spot is the sweep, and the second hot spot is the per hour generator work, whose share falls as the tier grows because steps per hour grow (25 on S, 800 on XL) while the generator is called once per cell per hour. (The 6% shown for the timer on S is a profiling artefact of the static build, where clock_gettime becomes a system call.)'));
add(H2('4.3 Work per grid size from make_grid'));
add(table(['Tier', 'n', 'dx (m)', 'Advection term 6/dx', 'Diffusion term 200/dx^2', 'Steps/hour', 'dt (s)', 'Steps in 48 h', 'Updates per member', 'One field (MB)'], [
  ['S', '120', '1000', '0.0060', '0.0002', '25', '144.00', '1,200', '1.73e7', '0.12'],
  ['M', '480', '250', '0.0240', '0.0032', '109', '33.03', '5,232', '1.21e9', '1.86'],
  ['L', '1200', '100', '0.0600', '0.0200', '320', '11.25', '15,360', '2.21e10', '11.56'],
  ['XL', '2400', '50', '0.1200', '0.0800', '800', '4.50', '38,400', '2.21e11', '46.16'],
], [550, 650, 750, 1150, 1250, 950, 850, 1100, 1250, 1138], { right: [1, 2, 3, 4, 5, 6, 7, 8, 9] }));
add(CAP('Table 4. Produced by tools/work_table.c from the instructor\'s make_grid. Every number of the handout\'s table is confirmed.'));
add(P('**Why halving grid spacing from 100 m to 50 m takes ten times as much work.** Halving dx gives 4 times as many cells, and the stable dt also shrinks. The limit has an advection term that grows like 1/dx and a diffusion term that grows like 1/dx^2. At 100 m diffusion is a quarter of the sum, at 50 m it is 40%, so the step count rises by 2.5 (320 to 800 per hour), between 2 (pure advection) and 4 (pure diffusion). 4 x 2.5 = 10.'));
add(H2('4.4 Work, memory and communication model'));
add(P('Serial time of a run with M members on an n x n grid:'));
add(CODE(['T(n, M) = 48 M n^2 ( steps_per_hour / R  +  t_host  +  t_stats )',
  'R = 2.70e8 cell updates/s,  t_host = 36.5 ns,  t_stats = 11.8 ns   (calibrated on tier S only)']));
add(table(['Prediction from S constants', 'Predicted (s)', 'Measured min (s)', 'Error'], [
  ['M, 4 members, 48 h', '19.97', '19.82', '+0.8%'],
  ['L, 1 member, 6 h', '10.65', '10.74', '-0.9%'],
  ['XL, 1 member, 1 h', '17.33', '20.96', '-17.3%'],
], [3800, 1900, 1900, 2038], { right: [1, 2, 3] }));
add(CAP('Table 5. The model meets a stated error of 5% on M and L and fails on XL, so for XL we use its own measured rate, 2.24e8 updates/s.'));
add(P('**Memory.** Per update the sweep moves about 32 bytes from memory if the three rows j-1, j, j+1 stay in cache (read C and S, write C_new, plus the write allocate of C_new) and does about 20 flops, so about 0.6 flops per byte: a memory bound kernel like Jacobi (Lecture 5, 0.17 to 0.25 flops per byte). One core at 2.7e8 updates/s needs 8.6 GB/s; our measured one core triad bandwidth is 13.3 GB/s (workspace) and 18.9 GB/s (laptop), so one core is not yet limited by DRAM, but 2 to 3 cores will be.'));
add(P('**Why XL is slower per update (a hypothesis to test in Phase 3).** The rows a step reuses are 3 rows of C plus one row each of S and C_new. On L that is 5 x 9.6 KB = 48 KB, which just fits the 48 KB L1 data cache; on XL it is 96 KB and does not, so row reuse falls back to L2. This is the cache blocking question that Phase 3 lists. On the laptop XL was slower still (24 MB L3 is smaller than the 138 MB XL working set) and the laptop was throttling.'));
add(P('**Communication (for MPI).** Per step and rank: 2 halo messages of 8(n+2) bytes; T_comm = 2(alpha + 8(n+2)/beta). Per hour: two reductions of 23 values. Per run: one reduction of the n^2 exceedance map. With alpha = 1 to 2 us and beta = 10 GB/s, halo time per XL step is about 5 us against 25.7 ms / p of compute (one core needs 25.7 ms per XL step).'));
add(H2('4.5 Serial fraction and Amdahl bound'));
add(P('If only the stencil runs in parallel, the rest (host work and statistics) is the serial fraction r, and Amdahl\'s law S(p) = 1 / (r + (1 - r)/p) bounds the speedup (Lecture 1, Lecture 5). r shrinks as the tier grows, which is Lecture 5\'s point that the serial fraction falls with problem size:'));
add(table(['Tier', 'r (host + stats share)', 'Bound 1/r', 'Bound at p = 8', 'Bound at p = 16'], [
  ['S', '0.343', '2.9', '2.35', '2.60'],
  ['M', '0.107', '9.4', '4.58', '6.14'],
  ['L', '0.039', '25.5', '6.28', '10.08'],
  ['XL', '0.013', '74.9', '7.32', '13.33']
], [1500, 2300, 1700, 2000, 2138], { right: [1, 2, 3, 4] }));
add(gap());
add(H2('4.7 A first "do not parallelize" case'));
add(P('The preliminary 1 km forecast (tier S) needs 3.1 s for all 32 members on one core. Even a perfect 8 way speedup saves under 3 s of a 60 minute window, while the Amdahl bound for a stencil only version is 2.9 and OpenMP overhead per 50 us step is large. Our current position, to be confirmed with Phase 2 data, is to keep the quick look serial (or at most an ensemble map) and spend parallel effort on L and XL.'));

// ---------- Closing ----------
add(H1('5. Limitations, disclosures and project files'));
add(B('The two test machines provide provisional timings under assumption A6. Once the course platform is available, we will repeat the measurements there to calibrate the same model.'));
add(B('L and XL were timed for 6 hours and 1 hour of one member and scaled; full runs will be timed in Phase 2. Laptop numbers varied by up to 50% because the machine slowed down; we report them only as labelled extra data.'));
add(B('We implemented the serial version in Phase 1. The parallel estimates in Sections 2.4 and 4.6 still need experimental verification.'));
add(B('**AI assistance (disclosed as the CCP rules require).** An AI assistant (Claude) was used to explain the specification, to write and debug the serial code and scripts, and to draft this report; the README lists what we asked it. Every result was produced by running the code, and each member must be able to explain every line in the defense. ChatGPT helped revise the wording and formatting.'));
add(P('**Files (in the GitHub repository linked on page 1):** `src/smog_serial.c`, `src/smog_common.h` (unchanged), `scripts/run_baseline.sh`, `tools/` (compare.py, bw_triad.c, work_table.c, digest.py), `logs/` (raw output, verification, profile), `results/` (timings.csv, summary.csv, work_table.csv), `README.md`.'));
add(new Paragraph({ children: [new ExternalHyperlink({ link: 'https://github.com/muhammadahmadanees-ai/pdc_ccp', children: [new TextRun({ text: 'https://github.com/muhammadahmadanees-ai/pdc_ccp', style: 'Hyperlink', color: '2B6CB0', underline: {} })] })], spacing: { after: 120 } }));
add(P('**References.** CC425 CCP handout (3 Oct 2026); SmogCast Data and Reference Specification v1.1 (13 Dec 2026); Lectures 1, 2, 3 and 5 and Lab Manual 1, CS4172 Fall 2026; An Introduction to Parallel Programming, 2nd ed., 2022.'));

const doc = new Document({
  creator: 'CCP-1 Team', title: 'CCP-1 SmogCast Phase 1',
  styles: {
    default: { document: { run: { font: FONT, size: 21 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 30, bold: true, color: '1A365D' }, paragraph: { spacing: { before: 300, after: 140 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 24, bold: true, color: '2C5282' }, paragraph: { spacing: { before: 220, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [
    { reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '\u2022', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 260 } } } }] },
    { reference: 'num', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500, hanging: 300 } } } }] },
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
      new TextRun({ text: 'CCP-1 SmogCast, Phase 1    page ', size: 16, color: '718096' }),
      new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '718096' })] })] }) },
    children: body,
  }],
});
Packer.toBuffer(doc).then(b => { fs.writeFileSync(__dirname + '/CCP1_SmogCast_Phase1_Report.docx', b); console.log('written'); });
