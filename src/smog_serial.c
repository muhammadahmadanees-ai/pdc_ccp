/* File:     smog_serial.c
 * Purpose:  CCP-1 SmogCast, Phase 1 serial baseline (Step 0 of the course
 *           workflow: a correct serial baseline before any parallel code).
 *           Advances PM2.5 for M ensemble members over 48 hours on an
 *           n x n grid with the 5-point upwind advection-diffusion stencil,
 *           writes the hourly statistics with the instructor's header and
 *           the exceedance total "# prob_sum N".
 *
 * Compile:  gcc -O2 -Wall -std=c11 -o smog_serial smog_serial.c -lm
 * Run:      ./smog_serial <n> <members> <out.txt> [inplace] [hours=K]
 *           ./smog_serial 120 32 mine_S.txt    (tier S, reference test)
 *           ./smog_serial 480 4  mine_M.txt    (tier M, reference test)
 *           The optional word "inplace" runs a deliberately WRONG version
 *           that updates one grid in place (Gauss-Seidel order). It exists
 *           only as evidence for the dependence analysis (A1.2): it must
 *           FAIL the reference test.
 *           The optional "hours=K" stops after K hours (K < 48). It is used
 *           only to time the large tiers L and XL for the model (A1.4);
 *           such a run is not a forecast and is not compared.
 *
 * Output:   out.txt   : one line per (member, hour), then # prob_sum N
 *           stdout    : timing breakdown and one CSV line for the scripts
 *
 * Input:    smog_common.h generates all inputs internally.
 *
 * Notes:
 * 1. Layout as in Lecture 5 and the spec: C[j*(n+2) + i], row j = y,
 *    column i = x, one ghost cell on each side.
 * 2. Double buffering: every step reads C and writes C_new only, then the
 *    two pointers are swapped (Lecture 5, "Why two grids?").
 * 3. Ghost ring set in BOTH grids every hour, because the update never
 *    writes the ghosts and the grids swap roles every step.
 * 4. The 48-hour peak is taken over the 48 end-of-hour fields only.
 * 5. Wall-clock timer: clock_gettime(CLOCK_MONOTONIC) (Lecture 1, Timing 1).
 */
#define _POSIX_C_SOURCE 199309L
#include <time.h>
#include "smog_common.h"

#define AT(C, i, j) (C)[(size_t)(j) * W + (i)]   /* i = x (col), j = y (row) */

static double Wtime(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return (double) t.tv_sec + 1.0e-9 * (double) t.tv_nsec;
}

static double* Alloc_field(int n) {
    double* a = calloc((size_t)(n + 2) * (n + 2), sizeof(double));
    if (!a) { fprintf(stderr, "out of memory for n = %d\n", n); exit(1); }
    return a;
}

/* One time step of the handout's update for every interior cell.
   C is the old field (time level k), C_new the new one (level k + 1).
   In the correct program C and C_new are different arrays.              */
static void Step(const double* C, double* C_new, const double* S, int n,
                 double dx, double dt, double u, double v) {
    const int W = n + 2;
    const double dx2 = dx * dx;
    for (int j = 1; j <= n; j++)            /* rows: south to north (y) */
        for (int i = 1; i <= n; i++) {      /* columns: west to east (x) */
            double c  = AT(C, i, j);
            double D  = KDIFF * (AT(C, i + 1, j) + AT(C, i - 1, j)
                               + AT(C, i, j + 1) + AT(C, i, j - 1) - 4.0 * c) / dx2;
            double Ax = (u > 0.0) ? u * (c - AT(C, i - 1, j)) / dx
                                  : u * (AT(C, i + 1, j) - c) / dx;
            double Ay = (v > 0.0) ? v * (c - AT(C, i, j - 1)) / dx
                                  : v * (AT(C, i, j + 1) - c) / dx;
            AT(C_new, i, j) = c + dt * (D - Ax - Ay - LAMBDA * c + AT(S, i, j));
        }
}

int main(int argc, char* argv[]) {
    if (argc < 4) {
        fprintf(stderr, "usage: %s <n> <members> <out.txt> [inplace] [hours=K]\n", argv[0]);
        return 1;
    }
    int n = strtol(argv[1], NULL, 10);
    int M = strtol(argv[2], NULL, 10);
    int inplace = 0, hours = HOURS;
    for (int a = 4; a < argc; a++) {
        if (strcmp(argv[a], "inplace") == 0) inplace = 1;
        else if (strncmp(argv[a], "hours=", 6) == 0) hours = strtol(argv[a] + 6, NULL, 10);
    }
    if (hours < 1 || hours > HOURS) { fprintf(stderr, "hours must be 1..48\n"); return 1; }
    if (n < 3 || M < 1 || M > 32) { fprintf(stderr, "need n >= 3, 1 <= M <= 32\n"); return 1; }
    FILE* out = fopen(argv[3], "w");
    if (!out) { fprintf(stderr, "cannot write %s\n", argv[3]); return 1; }

    const Grid g = make_grid(n);
    const int W = n + 2;
    const size_t cells = (size_t) W * W;
    double* C     = Alloc_field(n);
    double* C_new = Alloc_field(n);
    double* S     = Alloc_field(n);          /* source term, ug m^-3 s^-1 */
    double* peak  = Alloc_field(n);          /* 48-hour peak of each cell */
    long*   exc   = calloc(cells, sizeof(long));  /* members with peak > 250 */
    if (!exc) { fprintf(stderr, "out of memory\n"); return 1; }

    double t_stencil = 0.0, t_host = 0.0, t_stats = 0.0, t0;
    const double t_start = Wtime();

    for (int m = 0; m < M; m++) {
        /* Initial condition: 40 everywhere in both grids, peak 0 */
        t0 = Wtime();
        for (size_t k = 0; k < cells; k++) { C[k] = CBG; C_new[k] = CBG; peak[k] = 0.0; }
        t_host += Wtime() - t0;

        for (int h = 0; h < hours; h++) {
            /* Per-hour host work: wind, source field, ghost ring (both grids) */
            t0 = Wtime();
            double u, v;
            wind(m, h, &u, &v);
            fill_source(S, n, n, 1, g.dx, h);
            set_ghosts(C, n, n, 1, 1, h);
            set_ghosts(C_new, n, n, 1, 1, h);
            t_host += Wtime() - t0;

            /* steps_per_hour steps with u, v, S and the ghosts held constant */
            t0 = Wtime();
            for (int s = 0; s < g.steps_per_hour; s++) {
                if (inplace) {
                    Step(C, C, S, n, g.dx, g.dt, u, v);         /* WRONG on purpose */
                } else {
                    Step(C, C_new, S, n, g.dx, g.dt, u, v);
                    double* tmp = C; C = C_new; C_new = tmp;    /* swap pointers */
                }
            }
            t_stencil += Wtime() - t0;

            /* End of hour h: statistics labelled h + 1, then the peak */
            t0 = Wtime();
            Stats st;
            stats_zero(&st);
            accum_stats(C, n, n, 1, g.dx, &st);
            write_stats(out, m, h + 1, &st, n, g.dx);
            for (int j = 1; j <= n; j++)
                for (int i = 1; i <= n; i++)
                    if (AT(C, i, j) > AT(peak, i, j)) AT(peak, i, j) = AT(C, i, j);
            t_stats += Wtime() - t0;
        }
        /* After hour 48: does this member's peak exceed 250 in each cell? */
        for (int j = 1; j <= n; j++)
            for (int i = 1; i <= n; i++)
                if (AT(peak, i, j) > TAU2) AT(exc, i, j)++;
    }
    long prob_sum = 0;
    for (int j = 1; j <= n; j++)
        for (int i = 1; i <= n; i++) prob_sum += AT(exc, i, j);
    fprintf(out, "# prob_sum %ld\n", prob_sum);
    fclose(out);
    const double t_total = Wtime() - t_start;

    struct timespec res; clock_getres(CLOCK_MONOTONIC, &res);
    double updates = (double) M * hours * g.steps_per_hour * (double) n * n;
    printf("n = %d, members = %d, hours = %d, dx = %.3f m, dt = %.6f s, steps/hour = %d, steps = %d%s\n",
           n, M, hours, g.dx, g.dt, g.steps_per_hour, hours * g.steps_per_hour,
           inplace ? "  [INPLACE: wrong on purpose]" : "");
    printf("prob_sum = %ld\n", prob_sum);
    printf("T_total = %.4f s  stencil %.4f s (%.1f%%)  host %.4f s (%.1f%%)  stats+output %.4f s (%.1f%%)\n",
           t_total, t_stencil, 100 * t_stencil / t_total, t_host, 100 * t_host / t_total,
           t_stats, 100 * t_stats / t_total);
    printf("cell updates = %.4e, rate = %.4e updates/s, timer resolution = %ld ns\n",
           updates, updates / t_stencil, res.tv_nsec);
    printf("CSV,serial,%d,%d,%d,%d,%.6f,%.6f,%.6f,%.6f,%.4e\n", n, M, hours, hours * g.steps_per_hour,
           t_total, t_stencil, t_host, t_stats, updates / t_stencil);

    free(C); free(C_new); free(S); free(peak); free(exc);
    return 0;
}
