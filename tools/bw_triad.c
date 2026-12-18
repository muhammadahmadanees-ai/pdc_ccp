/* File:     bw_triad.c
 * Purpose:  Estimate sustained single-core memory bandwidth using the
 *           STREAM triad a[i] = b[i] + s*c[i] (24 bytes per element:
 *           2 loads + 1 store; write-allocate traffic not counted).
 *           This is the "roof" used in the A1.4 model (Lecture 5, memory
 *           traffic and a bandwidth ceiling; Lab 1, E2).
 * Compile:  gcc -O2 -Wall -std=c11 -o bw_triad bw_triad.c
 * Run:      ./bw_triad <n_elements> <reps>     e.g. ./bw_triad 20000000 10
 */
#define _POSIX_C_SOURCE 199309L
#include <stdio.h>
#include <stdlib.h>
#include <time.h>
static double Wtime(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t);
    return (double) t.tv_sec + 1e-9 * (double) t.tv_nsec; }
int main(int argc, char* argv[]) {
    if (argc != 3) { fprintf(stderr, "usage: %s <n> <reps>\n", argv[0]); return 1; }
    long n = strtol(argv[1], NULL, 10); int reps = strtol(argv[2], NULL, 10);
    double *a = malloc(n * sizeof(double)), *b = malloc(n * sizeof(double)), *c = malloc(n * sizeof(double));
    if (!a || !b || !c) { fprintf(stderr, "malloc failed\n"); return 1; }
    for (long i = 0; i < n; i++) { a[i] = 0.0; b[i] = 1.0; c[i] = 2.0; }
    double best = 1e30, s = 3.0;
    for (int r = 0; r < reps; r++) {
        double t0 = Wtime();
        for (long i = 0; i < n; i++) a[i] = b[i] + s * c[i];
        double t = Wtime() - t0; if (t < best) best = t;
    }
    double check = 0.0; for (long i = 0; i < n; i += 4096) check += a[i];
    printf("n = %ld (%.1f MB per array), best of %d: %.6f s, triad bandwidth = %.2f GB/s (check %.1f)\n",
           n, 8.0 * n / 1e6, reps, best, 24.0 * n / best / 1e9, check);
    printf("CSV,triad,%ld,%.6f,%.3f\n", n, best, 24.0 * n / best / 1e9);
    free(a); free(b); free(c); return 0;
}
