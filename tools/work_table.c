/* File:     work_table.c
 * Purpose:  Recalculate the handout values directly from make_grid() (A1.4):
 *           dx, dt, steps, cell updates per member, field size, and the
 *           split of the stability limit into its advection and diffusion parts.
 * Compile:  gcc -O2 -Wall -std=c11 -o work_table work_table.c -lm
 */
#include "../src/smog_common.h"
int main(void) {
    int tiers[4] = {120, 480, 1200, 2400}; const char* name[4] = {"S", "M", "L", "XL"};
    printf("tier,n,dx_m,adv_term,diff_term,dtmax_s,steps_per_hour,dt_s,steps_48h,updates_per_member,field_MB\n");
    for (int t = 0; t < 4; t++) {
        Grid g = make_grid(tiers[t]);
        double adv = 2.0 * UMAX / g.dx, dif = 4.0 * KDIFF / (g.dx * g.dx);
        double upd = (double) HOURS * g.steps_per_hour * (double) g.n * g.n;
        double mb = 8.0 * (g.n + 2.0) * (g.n + 2.0) / 1e6;
        printf("%s,%d,%.0f,%.4g,%.4g,%.4f,%d,%.4f,%d,%.4e,%.2f\n", name[t], g.n, g.dx, adv, dif,
               0.9 / (adv + dif), g.steps_per_hour, g.dt, HOURS * g.steps_per_hour, upd, mb);
    }
    return 0;
}
