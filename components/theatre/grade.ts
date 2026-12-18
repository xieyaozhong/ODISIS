// The page shows each painting through a CSS filter:
//   saturate(0.78) contrast(1.08) brightness(0.86)
// Canvas `ctx.filter` is not available in every browser (Safari), so the
// cutscene grades the painting's pixels once with the same math and reuses
// the result for every frame. That keeps the hand-off from <img> to canvas
// seamless everywhere, and saves filtering a full painting 60 times a second.

export const PAINTING_GRADE = { saturate: 0.78, contrast: 1.08, brightness: 0.86 };

/** Applies the grade in place to RGBA pixels (sRGB, as browsers do for CSS filter functions). */
export function gradePixels(data: Uint8ClampedArray, grade = PAINTING_GRADE) {
  const s = grade.saturate;
  const m = [
    0.213 + 0.787 * s,
    0.715 - 0.715 * s,
    0.072 - 0.072 * s,
    0.213 - 0.213 * s,
    0.715 + 0.285 * s,
    0.072 - 0.072 * s,
    0.213 - 0.213 * s,
    0.715 - 0.715 * s,
    0.072 + 0.928 * s,
  ];
  // contrast then brightness, on the clamped result of the saturate step
  const tone = new Uint8ClampedArray(256);
  for (let value = 0; value < 256; value += 1) {
    const contrasted = Math.min(1, Math.max(0, (value / 255 - 0.5) * grade.contrast + 0.5));
    tone[value] = Math.round(contrasted * grade.brightness * 255);
  }
  for (let index = 0; index < data.length; index += 4) {
    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    data[index] = tone[Math.min(255, Math.max(0, Math.round(m[0] * r + m[1] * g + m[2] * b)))];
    data[index + 1] = tone[Math.min(255, Math.max(0, Math.round(m[3] * r + m[4] * g + m[5] * b)))];
    data[index + 2] = tone[Math.min(255, Math.max(0, Math.round(m[6] * r + m[7] * g + m[8] * b)))];
  }
  return data;
}

const graded = new Map<string, HTMLCanvasElement>();

/** The painting with the page's grade applied, cached per image URL. */
export function gradedPainting(image: HTMLImageElement): HTMLCanvasElement | null {
  if (!image.complete || image.naturalWidth === 0) return null;
  const key = image.currentSrc || image.src;
  const cached = graded.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0);
  try {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    gradePixels(pixels.data);
    context.putImageData(pixels, 0, 0);
  } catch {
    // An unreadable image still plays, just ungraded.
  }
  // Keep only the latest few paintings around.
  if (graded.size >= 4) graded.delete(graded.keys().next().value as string);
  graded.set(key, canvas);
  return canvas;
}
