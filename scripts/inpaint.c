/* Fills a masked area with texture from the rest of the picture
   (multi-scale PatchMatch, after Barnes 2009 / Wexler 2007).
   usage: inpaint in.ppm hole.pgm nosource.pgm out.ppm [seed] [max vertical distance] */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define R 4
typedef struct { int w, h; float *c; unsigned char *hole, *bad; } Img;
static unsigned rs = 7;
static inline unsigned rnd(void) { rs ^= rs << 13; rs ^= rs >> 17; rs ^= rs << 5; return rs; }
static int geti(FILE *f) { int c = fgetc(f); while (c == '#' || c <= ' ') { if (c == '#') while (c != '\n') c = fgetc(f); c = fgetc(f); } int v = 0; while (c > ' ') { v = v * 10 + c - '0'; c = fgetc(f); } return v; }
static unsigned char *load(const char *p, int ch, int *w, int *h) { FILE *f = fopen(p, "rb"); fgetc(f); fgetc(f); *w = geti(f); *h = geti(f); geti(f); unsigned char *b = malloc((size_t)*w * *h * ch); if (fread(b, 1, (size_t)*w * *h * ch, f) == 0) exit(1); fclose(f); return b; }
static Img half(const Img *a) {
  Img b; b.w = (a->w + 1) / 2; b.h = (a->h + 1) / 2; b.c = calloc((size_t)b.w * b.h * 3, 4); b.hole = calloc((size_t)b.w * b.h, 1); b.bad = calloc((size_t)b.w * b.h, 1);
  for (int y = 0; y < b.h; y++) for (int x = 0; x < b.w; x++) {
    float s[3] = {0, 0, 0}; int n = 0, hc = 0, bc = 0, t = 0;
    for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { int X = 2 * x + i, Y = 2 * y + j; if (X >= a->w || Y >= a->h) continue; int k = Y * a->w + X; t++; if (a->hole[k]) { hc++; continue; } if (a->bad[k]) bc++; for (int q = 0; q < 3; q++) s[q] += a->c[k * 3 + q]; n++; }
    int k = y * b.w + x; b.hole[k] = hc * 2 > t || n == 0; b.bad[k] = bc > 0; if (n) for (int q = 0; q < 3; q++) b.c[k * 3 + q] = s[q] / n;
  }
  return b;
}
static inline float dist(const Img *m, int ax, int ay, int bx, int by, float best) {
  float d = 0; const int w = m->w;
  for (int j = -R; j <= R; j++) { int ya = ay + j; if (ya < 0 || ya >= m->h) continue; const float *pa = m->c + (ya * w + ax - R) * 3, *pb = m->c + ((by + j) * w + bx - R) * 3;
    for (int i = 0; i < 2 * R + 1; i++) { int xa = ax - R + i; if (xa < 0 || xa >= w) continue; float a = pa[i * 3] - pb[i * 3], b = pa[i * 3 + 1] - pb[i * 3 + 1], c = pa[i * 3 + 2] - pb[i * 3 + 2]; d += a * a + b * b + c * c; }
    if (d > best) return d; }
  return d;
}
int main(int n, char **v) {
  Img L[12]; int w, h, w2, h2; unsigned char *p = load(v[1], 3, &w, &h), *m = load(v[2], 1, &w2, &h2), *b = load(v[3], 1, &w2, &h2);
  if (n > 5) rs = atoi(v[5]) * 7919 + 1; int reach = n > 6 ? atoi(v[6]) : 1 << 20;
  L[0].w = w; L[0].h = h; L[0].c = malloc((size_t)w * h * 12); L[0].hole = malloc((size_t)w * h); L[0].bad = malloc((size_t)w * h);
  for (int i = 0; i < w * h * 3; i++) L[0].c[i] = p[i];
  for (int i = 0; i < w * h; i++) { L[0].hole[i] = m[i] > 127; L[0].bad[i] = b[i] > 127; }
  int lv = 1; while (lv < 6 && L[lv - 1].h > 90) { L[lv] = half(&L[lv - 1]); lv++; }
  int *pn = NULL, pw = 0, top = -1;
  for (int l = lv - 1; l >= 0; l--) {
    Img *a = &L[l]; int W = a->w, H = a->h, V = (reach >> l) + 1;
    /* which source centres are clean */
    unsigned char *ok = calloc((size_t)W * H, 1); int *list = malloc((size_t)W * H * 4), ln = 0;
    int *ii = calloc((size_t)(W + 1) * (H + 1), 4); for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) ii[(y + 1) * (W + 1) + x + 1] = ii[y * (W + 1) + x + 1] + ii[(y + 1) * (W + 1) + x] - ii[y * (W + 1) + x] + (a->hole[y * W + x] || a->bad[y * W + x]);
    for (int y = R; y < H - R; y++) for (int x = R; x < W - R; x++) { int s = ii[(y + R + 1) * (W + 1) + x + R + 1] - ii[(y - R) * (W + 1) + x + R + 1] - ii[(y + R + 1) * (W + 1) + x - R] + ii[(y - R) * (W + 1) + x - R]; if (!s) { ok[y * W + x] = 1; list[ln++] = y * W + x; } }
    if (ln < 60 && l > 0 && top < 0) { free(ok); free(list); free(ii); continue; }   /* too small to copy from yet */
    if (top < 0) top = l;
    /* targets: every patch touching the hole */
    int *hi = calloc((size_t)(W + 1) * (H + 1), 4); for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) hi[(y + 1) * (W + 1) + x + 1] = hi[y * (W + 1) + x + 1] + hi[(y + 1) * (W + 1) + x] - hi[y * (W + 1) + x] + a->hole[y * W + x];
    unsigned char *tg = calloc((size_t)W * H, 1); int *tl = malloc((size_t)W * H * 4), tn = 0;
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { int x0 = x - R < 0 ? 0 : x - R, y0 = y - R < 0 ? 0 : y - R, x1 = x + R + 1 > W ? W : x + R + 1, y1 = y + R + 1 > H ? H : y + R + 1; if (hi[y1 * (W + 1) + x1] - hi[y0 * (W + 1) + x1] - hi[y1 * (W + 1) + x0] + hi[y0 * (W + 1) + x0]) { tg[y * W + x] = 1; tl[tn++] = y * W + x; } }
    /* how deep inside the hole each pixel lies */
    float *dep = calloc((size_t)W * H, 4); { int *q = malloc((size_t)W * H * 4), qa = 0, qb = 0; for (int i = 0; i < W * H; i++) dep[i] = a->hole[i] ? -1 : 0; for (int i = 0; i < W * H; i++) if (!a->hole[i]) q[qb++] = i; while (qa < qb) { int k = q[qa++], x = k % W, y = k / W; const int dx[4] = {1, -1, 0, 0}, dy[4] = {0, 0, 1, -1}; for (int d = 0; d < 4; d++) { int X = x + dx[d], Y = y + dy[d]; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; int K = Y * W + X; if (dep[K] < 0) { dep[K] = dep[k] + 1; if (l == top) memcpy(a->c + K * 3, a->c + k * 3, 12); q[qb++] = K; } } } free(q); }
    int *nn = malloc((size_t)W * H * 4); float *nd = malloc((size_t)W * H * 4);
    for (int t = 0; t < tn; t++) { int k = tl[t], x = k % W, y = k / W, s = -1; if (pn) { int q = pn[(y / 2) * pw + x / 2]; if (q >= 0) { int X = (q % pw) * 2 + (x & 1), Y = (q / pw) * 2 + (y & 1); if (X < W && Y < H && ok[Y * W + X] && abs(Y - y) <= V) s = Y * W + X; } } for (int g = 0; s < 0 && g < 4000; g++) { int q = list[rnd() % ln]; if (g > 3990 || abs(q / W - y) <= V) s = q; } nn[k] = s; }
    int em = l == top ? 24 : l > 1 ? 12 : l == 1 ? 6 : 3; float *acc = malloc((size_t)W * H * 16);
    for (int e = 0; e < em; e++) {
      if (e == 0 && pn) goto vote0;
      for (int t = 0; t < tn; t++) { int k = tl[t]; nd[k] = dist(a, k % W, k / W, nn[k] % W, nn[k] / W, 1e30f); }
      for (int it = 0; it < 4; it++) for (int t = 0; t < tn; t++) {
        int k = tl[it & 1 ? tn - 1 - t : t], x = k % W, y = k / W, s = it & 1 ? 1 : -1;
        for (int d = 0; d < 2; d++) { int X = x + (d ? 0 : s), Y = y + (d ? s : 0); if (X < 0 || Y < 0 || X >= W || Y >= H || !tg[Y * W + X]) continue; int q = nn[Y * W + X], qx = q % W - (d ? 0 : s), qy = q / W - (d ? s : 0); if (qx < R || qy < R || qx >= W - R || qy >= H - R || !ok[qy * W + qx] || abs(qy - y) > V) continue; float D = dist(a, x, y, qx, qy, nd[k]); if (D < nd[k]) { nd[k] = D; nn[k] = qy * W + qx; } }
        for (int r = W > H ? W : H; r > 1; r /= 2) { int qx = nn[k] % W + (int)(rnd() % (2 * r + 1)) - r, qy = nn[k] / W + (int)(rnd() % (2 * r + 1)) - r; if (qx < R || qy < R || qx >= W - R || qy >= H - R || !ok[qy * W + qx] || abs(qy - y) > V) continue; float D = dist(a, x, y, qx, qy, nd[k]); if (D < nd[k]) { nd[k] = D; nn[k] = qy * W + qx; } }
      }
    vote0:;
      if (e == 0 && pn) for (int t = 0; t < tn; t++) nd[tl[t]] = 1;
      float mean = 0; for (int t = 0; t < tn; t++) mean += nd[tl[t]]; mean = mean / tn + 1; memset(acc, 0, (size_t)W * H * 16);
      /* the last passes keep only close matches, so the fill stays crisp */
      float sharp = e > em - 3 ? 4 : 1.5f;
      for (int t = 0; t < tn; t++) { int k = tl[t], x = k % W, y = k / W, q = nn[k], qx = q % W, qy = q / W; float wt = expf(-nd[k] * sharp / mean) * powf(1.25f, -dep[k]) + 1e-12f;
        for (int j = -R; j <= R; j++) for (int i = -R; i <= R; i++) { int X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; int K = Y * W + X; if (!a->hole[K]) continue; float g = wt * expf(-(i * i + j * j) / (l == 0 ? 3.f : 8.f)); const float *c = a->c + ((qy + j) * W + qx + i) * 3; acc[K * 4] += c[0] * g; acc[K * 4 + 1] += c[1] * g; acc[K * 4 + 2] += c[2] * g; acc[K * 4 + 3] += g; } }
      for (int K = 0; K < W * H; K++) if (a->hole[K] && acc[K * 4 + 3] > 0) for (int c = 0; c < 3; c++) a->c[K * 3 + c] = acc[K * 4 + c] / acc[K * 4 + 3];
    }
    for (int i = 0; i < W * H; i++) if (!tg[i]) nn[i] = -1;
    if (pn) free(pn); pn = nn; pw = W; free(nd); free(acc); free(ok); free(list); free(ii); free(hi); free(tg); free(tl); free(dep);
  }
  FILE *f = fopen(v[4], "wb"); fprintf(f, "P6\n%d %d\n255\n", w, h); for (int i = 0; i < w * h * 3; i++) { float c = L[0].c[i]; fputc(c < 0 ? 0 : c > 255 ? 255 : (int)(c + .5f), f); } fclose(f); return 0;
}
