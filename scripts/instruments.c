/* The instruments of the score, built from nothing but sines and noise.
   No recording is used anywhere: every voice, string, reed and drum in the
   game starts here.

   gcc -O3 -march=native -ffast-math -o instruments instruments.c -lm
   instruments <name> <midi> <seconds> <seed> <out.f32>

   Output: mono 32-bit float at 44.1 kHz. scripts/build-score.py calls this. */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define SR 44100
#define TAU 6.283185307179586

static unsigned long long state = 88172645463325252ULL;
static double uni(void) {
  state ^= state << 13; state ^= state >> 7; state ^= state << 17;
  return (state >> 11) * (1.0 / 9007199254740992.0);
}
static double gauss(void) { double a = uni() + 1e-12, b = uni(); return sqrt(-2 * log(a)) * cos(TAU * b); }

/* Slow random drift: a smooth curve through random points, `rate` a second. */
typedef struct { double rate; int n; float *p; } Drift;
static Drift drift(double rate, double seconds) {
  Drift d = {rate, (int)(rate * seconds) + 6, 0};
  d.p = malloc(d.n * sizeof(float));
  for (int i = 0; i < d.n; i++) d.p[i] = gauss();
  return d;
}
static double at(const Drift *d, double t) {
  double x = t * d->rate + 1; int i = (int)x; double f = x - i;
  if (i > d->n - 3) { i = d->n - 3; f = 1; }
  const float *p = d->p + i;
  double a = -.5 * p[-1] + 1.5 * p[0] - 1.5 * p[1] + .5 * p[2];
  double b = p[-1] - 2.5 * p[0] + 2 * p[1] - .5 * p[2], c = -.5 * p[-1] + .5 * p[1];
  return ((a * f + b) * f + c) * f + p[0];
}

/* Resonances: a throat multiplies them in a row, a wooden soundbox adds bumps
   to a level floor. */
typedef struct { double f, b; } Peak;
typedef enum { THROAT, WOOD } Body;
static double resonate(Body body, double f, const Peak *k, int n, double stretch) {
  if (body == WOOD) {
    double g = .22;
    for (int i = 0; i < n; i++) { double x = (f - k[i].f * stretch) / (k[i].b * .5); g += (1 - i * .08) / sqrt(1 + x * x); }
    double r = f / 4800; return g / (1 + r * r);
  }
  double g = 1;
  for (int i = 0; i < n; i++) {
    double F = k[i].f * stretch, r = f / F, d = 1 - r * r, e = f * k[i].b / (F * F);
    g /= sqrt(d * d + e * e);
  }
  return g;
}

typedef struct {
  int players; double cents;            /* how far apart they are in pitch */
  double vibRate, vibDepth, vibDelay;   /* Hz, cents, seconds */
  double wander;                        /* cents of slow drift */
  double slope;                         /* dB per octave of the source */
  double even;                          /* level of the even harmonics, 1 = full */
  Body body; const Peak *peaks; int nPeaks;
  double spread;                        /* difference between throats */
  double air, airLow, airHigh;          /* breath or bow noise */
  double shimmer, top;                  /* dB of level drift; highest partial in Hz */
  double scoop, scoopTime;              /* cents below at the start */
  double attack, stagger;               /* seconds */
} Voice;

/* Sustained sound: every player is a stack of harmonics with a life of its own. */
static void sing(double *mix, int n, double f0, const Voice *v) {
  const int block = 32;
  double seconds = n / (double)SR;
  for (int p = 0; p < v->players; p++) {
    int many = v->players > 1;
    double detune = many ? gauss() * v->cents : 0, vr = v->vibRate * (1 + gauss() * .07);
    double vd = v->vibDepth * (1 + gauss() * .25), vibPhase = uni() * TAU, size = 1 + gauss() * v->spread;
    double start = many ? uni() * v->stagger : 0, level = many ? pow(10, gauss() * 1.6 / 20) : 1;
    Drift w = drift(2.2, seconds + 2), s = drift(3.1, seconds + 2), vv = drift(1.3, seconds + 2);
    int K = (int)(v->top / f0); if (K < 1) K = 1;
    double *ph = malloc(K * sizeof(double)), *amp = calloc(K, sizeof(double));
    double *next = malloc(K * sizeof(double)), *shim = malloc(K * sizeof(double));
    for (int k = 0; k < K; k++) { ph[k] = many ? uni() * TAU : 0; shim[k] = uni() * TAU; }
    for (int i = 0; i < n; i += block) {
      double t = i / (double)SR, u = t - start; if (u < 0) u = 0;
      double grow = v->vibDelay > 0 ? 1 / (1 + exp(-(u - v->vibDelay) * 9)) : 1;
      vibPhase += TAU * vr * (1 + .06 * at(&vv, t)) * block / SR;
      double cents = detune + v->wander * at(&w, t) + vd * grow * sin(vibPhase) - v->scoop * exp(-u / (v->scoopTime + 1e-6));
      double f = f0 * pow(2, cents / 1200), env = v->attack > 0 ? 1 - exp(-u / v->attack) : 1;
      env *= level * pow(10, v->shimmer * at(&s, t) / 20) * (1 + .12 * grow * (vd / 40) * sin(vibPhase + 1.1));
      if (t < start) env = 0;
      for (int k = 0; k < K; k++) {
        double h = f * (k + 1), a = pow(k + 1, v->slope / 6.0206) * resonate(v->body, h, v->peaks, v->nPeaks, size);
        if (k & 1) a *= v->even;
        if (h > v->top * .8) a *= fmax(0, 1 - (h - v->top * .8) / (v->top * .2));
        next[k] = a * env * (1 + .1 * sin(shim[k] + t * (2 + k % 5)));
      }
      int m = block < n - i ? block : n - i;
      for (int k = 0; k < K; k++) {
        double inc = TAU * f * (k + 1) / SR, a = amp[k], da = (next[k] - a) / block, q = ph[k];
        for (int j = 0; j < m; j++) { mix[i + j] += (a + da * j) * sin(q); q += inc; }
        ph[k] = fmod(q, TAU); amp[k] = next[k];
      }
    }
    if (v->air > 0) { /* breath: noise through the same resonances */
      double z[5][2] = {{0}}, hp = 0, prev = 0, lp = 0, keep = exp(-TAU * v->airLow / SR), open = 1 - exp(-TAU * v->airHigh / SR);
      int np = v->nPeaks < 5 ? v->nPeaks : 5;
      for (int i = 0; i < n; i++) {
        double u = i / (double)SR - start; if (u < 0) continue;
        double x = gauss(), y = 0; hp = .5 * (1 + keep) * (x - prev) + keep * hp; prev = x; lp += (hp - lp) * open;
        for (int q = 0; q < np; q++) {
          double F = v->peaks[q].f * size, r = exp(-M_PI * v->peaks[q].b * 2.2 / SR);
          double o = lp * (1 - r) + 2 * r * cos(TAU * F / SR) * z[q][0] - r * r * z[q][1];
          z[q][1] = z[q][0]; z[q][0] = o; y += o / (1 + q * .35);
        }
        mix[i] += y * v->air * level * (1 - exp(-u / (v->attack * .4 + .01)));
      }
    }
    free(ph); free(amp); free(next); free(shim); free(w.p); free(s.p); free(vv.p);
  }
}

/* A stroke of the bow or a shout: loud and bright, then sinking and darkening. */
static void stroke(double *mix, int n, double fall, double low, double end, double bright, double dark, double darkTime) {
  double a = 0, b = 0;
  for (int i = 0; i < n; i++) {
    double t = i / (double)SR, e = low + (1 - low) * exp(-t / fall); if (t > end) e *= exp(-(t - end) / .12);
    double c = 1 - exp(-TAU * (dark + (bright - dark) * exp(-t / darkTime)) / SR);
    a += (mix[i] * e - a) * c; b += (a - b) * c; mix[i] = b;
  }
}

/* One ringing mode; `bend` starts it sharp and lets it settle. */
static void ring(double *mix, int n, double f, double amp, double t60, double phase, double bend, double bendTime) {
  double q = phase, e = 1, dk = exp(-log(1000) / (t60 * SR));
  for (int i = 0; i < n && e > 1e-6; i++) { mix[i] += amp * e * sin(q); q += TAU * f * (1 + bend * exp(-i / (bendTime * SR))) / SR; e *= dk; }
}
static void burst(double *mix, int n, double amp, double t60, double low, double high, double delay) {
  double a = 1 - exp(-TAU * high / SR), b = exp(-TAU * low / SR), lp = 0, lp2 = 0, hp = 0, prev = 0, e = 1, dk = exp(-log(1000) / (t60 * SR));
  int d = delay * SR;
  for (int i = d; i < n && e > 1e-6; i++) {
    lp += (gauss() - lp) * a; lp2 += (lp - lp2) * a; hp = b * (hp + lp2 - prev); prev = lp2;
    mix[i] += amp * hp * e * fmin(1, (i - d) / (.0008 * SR)); e *= dk;
  }
}
/* A big skin over a hollow log: membrane modes, sagging as the blow fades. */
static void skin(double *mix, int n, double f, double hard, double t60, double drop) {
  static const double r[] = {1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.6, 4.06, 4.6, 5.13};
  for (int i = 0; i < 12; i++) {
    double g = pow(hard, i * .35) / (1 + i * .4);
    ring(mix, n, f * r[i] * (1 + gauss() * .006), g, t60 / (1 + i * .62), uni() * .6, drop, .045);
  }
  ring(mix, n, f * .5, .16, t60 * 1.15, 0, drop * .6, .06);
  burst(mix, n, 1.7 * hard, .07, 60, 900 + 2600 * hard, 0);
  burst(mix, n, .5 * hard, .018, 900, 7000, 0);
  burst(mix, n, .34, .42, 50, 260, 0);
}
/* A stiff gut string, plucked at `pluck` of its length. */
static void gut(double *mix, int n, double f, double t60, double stiff, double pluck, double bright, double fall, double bend, double bendTime, double top) {
  for (int k = 1; k < 90; k++) {
    double h = f * k * sqrt(1 + stiff * k * k); if (h > top) break;
    ring(mix, n, h * (1 + gauss() * .0004), fabs(sin(M_PI * k * pluck)) / pow(k, fall) * pow(bright, k * .1), t60 / (1 + pow(k, 1.25) * .085), uni() * .4, bend, bendTime);
  }
}

int main(int argc, char **argv) {
  if (argc < 6) return 2;
  const char *name = argv[1]; double midi = atof(argv[2]);
  int n = atof(argv[3]) * SR; double *mix = calloc(n, sizeof(double)), f = 440 * pow(2, (midi - 69) / 12);
  state ^= (unsigned long long)atoi(argv[4]) * 0x9E3779B97F4A7C15ULL; for (int i = 0; i < 20; i++) uni();

  static const Peak MEN_O[] = {{430, 56}, {950, 72}, {2550, 136}, {2950, 152}, {3400, 208}};
  static const Peak MEN_A[] = {{620, 85}, {1060, 100}, {2550, 180}, {2950, 200}, {3400, 280}};
  static const Peak WOMEN_A[] = {{760, 95}, {1180, 110}, {2850, 210}, {3850, 280}, {4700, 380}};
  static const Peak WOMEN_U[] = {{400, 75}, {810, 100}, {2700, 230}, {3600, 330}, {4600, 420}};
  static const Peak SOLO[] = {{640, 100}, {1300, 125}, {2850, 200}, {3500, 260}, {4600, 460}};
  static const Peak LOW_WOOD[] = {{98, 28}, {182, 42}, {355, 77}, {620, 154}, {1050, 294}, {2300, 770}};
  static const Peak HIGH_WOOD[] = {{235, 78}, {430, 130}, {610, 208}, {960, 416}, {1550, 832}, {2900, 1950}};
  static const Peak REED[] = {{520, 230}, {980, 330}, {1900, 520}, {2900, 900}};
  static const struct { const char *name; Voice v; } VOICES[] = {
    /*            players     vibrato       drift slope  even                      spread  air                shimmer   scoop     attack */
    {"men",     {14, 9,  5.1, 16, 0,   7, -7,   1,   THROAT, MEN_O, 5,     .055, .02,   200, 5200, 1.1, 5600, 0, 1,     .12, .3}},
    {"menopen", {16, 10, 5.3, 20, 0,   8, -9.5, 1,   THROAT, MEN_A, 5,     .055, .012,  200, 6000, 1.2, 6400, 0, 1,     .1, .2}},
    {"women",   {13, 8,  5.5, 34, 0,   7, -6.6, 1,   THROAT, WOMEN_A, 5,   .05,  .022,  300, 7000, 1.1, 7600, 0, 1,     .12, .3}},
    {"hum",     {12, 8,  5.2, 27, 0,   7, -12,  1,   THROAT, WOMEN_U, 5,   .05,  .013,  300, 5600, 1.1, 5600, 0, 1,     .16, .4}},
    {"solo",    {1,  0,  5.4, 58, .5,  6, -7.5, 1,   THROAT, SOLO, 5,      0,    .05,   500, 7000, .7,  8200, 130, .08, .06, 0}},
    {"chant",   {14, 14, 5.1, 10, .3,  9, -7,   1,   THROAT, MEN_O, 5,     .06,  .06,   250, 5200, 1,   6000, 60, .06,  .02, .035}},
    {"celli",   {11, 7,  5.3, 24, 0,   6, -7.5, 1,   WOOD, LOW_WOOD, 6,    .09,  .006,  500, 3800, 1.4, 7500, 0, 1,     .1, .2}},
    {"violas",  {13, 8,  5.7, 17, 0,   6, -7.5, 1,   WOOD, HIGH_WOOD, 6,   .08,  .0045, 900, 5200, 1.4, 6800, 0, 1,     .1, .2}},
    {"marcato", {8,  7,  5.3, 24, .2,  5, -5.6, 1,   WOOD, LOW_WOOD, 6,    .09,  .05,   700, 5200, 1,   7000, 20, .05,  .035, .02}},
    {"reed",    {1,  0,  5.0, 36, .42, 5, -7.4, .34, THROAT, REED, 4,      0,    .017,  600, 5200, .8,  6400, 150, .06, .045, 0}},
  };
  int found = 0;
  for (size_t i = 0; i < sizeof VOICES / sizeof *VOICES; i++) if (!strcmp(name, VOICES[i].name)) { sing(mix, n, f, &VOICES[i].v); found = 1; }

  if (!strcmp(name, "marcato")) stroke(mix, n, .4, .6, .55, 6500, 1400, .16);
  else if (!strcmp(name, "chant")) stroke(mix, n, .3, .25, .6, 5200, 700, .3);
  else if (!strcmp(name, "drum")) skin(mix, n, f, 1, 1.7, .32);
  else if (!strcmp(name, "drumsoft")) skin(mix, n, f, .42, 1.5, .2);
  else if (!strcmp(name, "tom")) { skin(mix, n, f, .8, .7, .22); burst(mix, n, .5, .05, 300, 3800, 0); }
  else if (!strcmp(name, "dum")) { skin(mix, n, f, .5, .62, .1); burst(mix, n, .16, .1, 900, 4200, .002); }
  else if (!strcmp(name, "tek")) { skin(mix, n, f, .9, .2, .03); burst(mix, n, 1.5, .045, 1100, 6500, 0); burst(mix, n, .5, .13, 1800, 6000, .003); }
  else if (!strcmp(name, "gong")) { /* the low modes speak first, the shimmer blooms after */
    static const double r[] = {.5, 1, 1.18, 1.51, 2.02, 2.31, 2.74, 3.02, 3.41, 3.95, 4.37, 5.13, 5.88, 6.7, 7.9};
    double *late = calloc(n, sizeof(double));
    for (int i = 0; i < 15; i++) for (int j = 0; j < 2; j++)
      ring(i > 4 ? late : mix, n, f * r[i] * (1 + (j ? .0035 : 0) + gauss() * .001), (i == 1 ? 1 : .62) / (1 + i * .2), 7.5 / (1 + i * .22), uni() * TAU, 0, 1);
    for (int i = 0; i < n; i++) mix[i] += late[i] * (1 - exp(-i / (.22 * SR)));
    burst(mix, n, .5, .05, 100, 1500, 0); free(late);
  } else if (!strcmp(name, "bow")) { /* a war bow's string, heard from inside the bow */
    gut(mix, n, f, 5.2, .00012, .09, .93, .62, .034, .06, 6800); gut(mix, n, f * 1.0035, 4.4, .00012, .17, .86, .8, .034, .06, 4200);
    ring(mix, n, f * .5, .55, 2.6, 0, .05, .08);
    ring(mix, n, 104, .5, .32, .3, .1, .03); ring(mix, n, 171, .32, .22, .1, 0, 1); ring(mix, n, 262, .2, .14, 0, 0, 1);
    burst(mix, n, .85, .035, 700, 6000, 0); burst(mix, n, .55, .12, 90, 900, .001);
  } else if (!strcmp(name, "lyre")) {
    gut(mix, n, f, 2.8, .00005, .3, .82, 1, .006, .04, 4600); gut(mix, n, f * 1.0024, 2.4, .00005, .38, .8, 1, .006, .04, 4000);
    ring(mix, n, 196, .16, .2, 0, 0, 1); ring(mix, n, 330, .1, .16, .5, 0, 1); burst(mix, n, .12, .018, 900, 5000, 0);
  } else if (!found) return 1;

  double peak = 1e-9, mean = 0; float *out = malloc(n * sizeof(float));
  for (int i = 0; i < n; i++) mean += mix[i] / n;
  for (int i = 0; i < n; i++) { mix[i] -= mean * fmin(1, i / 400.); if (fabs(mix[i]) > peak) peak = fabs(mix[i]); }
  for (int i = 0; i < n; i++) out[i] = mix[i] * .9 / peak;
  FILE *o = fopen(argv[5], "wb"); fwrite(out, sizeof(float), n, o); fclose(o);
  return 0;
}
