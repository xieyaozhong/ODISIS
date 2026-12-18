// Where things are in each background painting (1600 × 900 image pixels),
// so cutscenes play on the original art: the hero, the target of the
// action, the ground figures stand on, the sea, the sky, fires and moons.
// Several scenes share one painting at different focal points, so each
// painting has "spots" chosen by the scene's focal x.

export const ART_WIDTH = 1600;
export const ART_HEIGHT = 900;

export type Pt = { x: number; y: number };
export type Rect = [number, number, number, number]; // x0, y0, x1, y1

export type ArtSpot = {
  /** Focal x (0–1) this spot is for. */
  fx: number;
  /** Where the protagonist (or the acting group) is. */
  hero: Pt;
  /** What the action is aimed at. */
  other: Pt;
  /** Ground / deck line for added figures, and their height in px. */
  ground: number;
  figureH: number;
  /** x positions where added figures may stand, nearest first. */
  stand: number[];
};

export type ArtMap = {
  sky: Rect;
  sea: Rect[];
  /** Fires and braziers: x, y, radius. */
  fires: Array<[number, number, number]>;
  moons: Array<[number, number, number]>;
  lightning?: Pt[];
  ghosts?: Rect;
  whirl?: [number, number, number, number]; // cx, cy, rx, ry
  smoke?: Pt[];
  /** Painting's base mood for added silhouettes' rim light. */
  rim: string;
  spots: ArtSpot[];
};

const BRONZE_RIM = "rgba(222, 168, 98, 0.95)";
const COLD_RIM = "rgba(170, 205, 215, 0.9)";

export const ART_MAPS: Record<string, ArtMap> = {
  departure: {
    sky: [640, 30, 1560, 280],
    sea: [[700, 440, 1600, 900], [0, 760, 1600, 900]],
    fires: [[950, 340, 120], [1100, 320, 130], [1250, 320, 120], [1380, 345, 90]],
    moons: [[575, 125, 50]],
    rim: BRONZE_RIM,
    spots: [
      { fx: 0.5, hero: { x: 605, y: 420 }, other: { x: 1120, y: 340 }, ground: 552, figureH: 230, stand: [500, 455, 410] },
      { fx: 0.15, hero: { x: 150, y: 520 }, other: { x: 560, y: 430 }, ground: 585, figureH: 150, stand: [240, 300, 190] },
    ],
  },
  agamemnon: {
    sky: [420, 30, 1560, 230],
    sea: [[600, 380, 1600, 900], [0, 760, 1600, 900]],
    fires: [],
    moons: [[930, 140, 52]],
    rim: COLD_RIM,
    spots: [
      { fx: 0.32, hero: { x: 470, y: 520 }, other: { x: 1000, y: 420 }, ground: 640, figureH: 220, stand: [400, 345, 300] },
      { fx: 0.5, hero: { x: 470, y: 520 }, other: { x: 1340, y: 500 }, ground: 640, figureH: 220, stand: [400, 345, 300] },
      { fx: 0.66, hero: { x: 470, y: 520 }, other: { x: 1480, y: 520 }, ground: 640, figureH: 220, stand: [400, 345, 300] },
    ],
  },
  "crew-rivalry": {
    sky: [120, 20, 1500, 220],
    sea: [[0, 400, 500, 560], [1280, 600, 1600, 900]],
    fires: [],
    moons: [[370, 150, 55]],
    rim: BRONZE_RIM,
    spots: [
      { fx: 0.22, hero: { x: 430, y: 450 }, other: { x: 750, y: 360 }, ground: 720, figureH: 380, stand: [180, 120, 240] },
      { fx: 0.5, hero: { x: 640, y: 430 }, other: { x: 820, y: 400 }, ground: 720, figureH: 380, stand: [1080, 200, 1140] },
      { fx: 0.68, hero: { x: 900, y: 430 }, other: { x: 1300, y: 340 }, ground: 720, figureH: 380, stand: [1180, 1110, 240] },
      { fx: 0.85, hero: { x: 1300, y: 350 }, other: { x: 1060, y: 420 }, ground: 480, figureH: 250, stand: [1420, 1480, 1200] },
    ],
  },
  islands: {
    sky: [600, 30, 1550, 300],
    sea: [[300, 585, 1300, 770]],
    fires: [],
    moons: [[1065, 215, 70]],
    smoke: [{ x: 1400, y: 760 }, { x: 1520, y: 720 }],
    rim: BRONZE_RIM,
    spots: [
      { fx: 0.11, hero: { x: 180, y: 500 }, other: { x: 400, y: 640 }, ground: 590, figureH: 110, stand: [300, 340, 260] },
      { fx: 0.3, hero: { x: 410, y: 640 }, other: { x: 560, y: 780 }, ground: 700, figureH: 160, stand: [620, 680, 560] },
      { fx: 0.46, hero: { x: 200, y: 520 }, other: { x: 880, y: 500 }, ground: 600, figureH: 120, stand: [330, 380, 290] },
      { fx: 0.6, hero: { x: 1270, y: 600 }, other: { x: 1425, y: 470 }, ground: 628, figureH: 95, stand: [1200, 1160, 1330] },
      { fx: 0.71, hero: { x: 880, y: 500 }, other: { x: 1300, y: 330 }, ground: 545, figureH: 70, stand: [950, 1000, 820] },
    ],
  },
  monsters: {
    sky: [900, 80, 1580, 420],
    sea: [[940, 600, 1600, 900]],
    fires: [],
    moons: [[1395, 380, 45]],
    rim: BRONZE_RIM,
    spots: [
      { fx: 0.25, hero: { x: 300, y: 700 }, other: { x: 607, y: 157 }, ground: 830, figureH: 170, stand: [420, 220, 520] },
      { fx: 0.5, hero: { x: 420, y: 730 }, other: { x: 607, y: 157 }, ground: 840, figureH: 170, stand: [540, 330, 640] },
      { fx: 0.66, hero: { x: 1380, y: 640 }, other: { x: 1000, y: 290 }, ground: 690, figureH: 60, stand: [1340, 1420, 1300] },
    ],
  },
  "giant-hunger": {
    sky: [600, 0, 1600, 220],
    sea: [[1050, 520, 1600, 900]],
    fires: [],
    moons: [[1200, 55, 40]],
    rim: BRONZE_RIM,
    spots: [
      { fx: 0.36, hero: { x: 720, y: 560 }, other: { x: 570, y: 250 }, ground: 640, figureH: 140, stand: [820, 880, 760] },
      { fx: 0.84, hero: { x: 880, y: 290 }, other: { x: 1350, y: 140 }, ground: 640, figureH: 140, stand: [960, 1010, 900] },
    ],
  },
  "proteus-egypt": {
    sky: [60, 20, 1560, 230],
    sea: [[0, 520, 1600, 620]],
    fires: [],
    moons: [[330, 125, 50]],
    rim: COLD_RIM,
    spots: [
      { fx: 0.17, hero: { x: 180, y: 480 }, other: { x: 680, y: 200 }, ground: 560, figureH: 110, stand: [280, 320, 120] },
      { fx: 0.45, hero: { x: 560, y: 690 }, other: { x: 720, y: 120 }, ground: 780, figureH: 170, stand: [600, 520, 680] },
      { fx: 0.7, hero: { x: 940, y: 690 }, other: { x: 720, y: 140 }, ground: 780, figureH: 170, stand: [980, 900, 1060] },
      { fx: 0.83, hero: { x: 1290, y: 340 }, other: { x: 720, y: 140 }, ground: 585, figureH: 230, stand: [1180, 1400, 1130] },
    ],
  },
  "witch-underworld": {
    sky: [480, 20, 1560, 260],
    sea: [[880, 620, 1600, 900]],
    fires: [[230, 450, 50]],
    moons: [[1090, 105, 90]],
    ghosts: [1130, 360, 1600, 820],
    smoke: [{ x: 230, y: 430 }],
    rim: COLD_RIM,
    spots: [
      { fx: 0.3, hero: { x: 400, y: 400 }, other: { x: 850, y: 125 }, ground: 690, figureH: 270, stand: [250, 180, 470] },
      { fx: 0.48, hero: { x: 690, y: 330 }, other: { x: 1060, y: 560 }, ground: 690, figureH: 270, stand: [560, 500, 820] },
      { fx: 0.58, hero: { x: 690, y: 330 }, other: { x: 1300, y: 520 }, ground: 690, figureH: 270, stand: [560, 500, 820] },
      { fx: 0.72, hero: { x: 960, y: 640 }, other: { x: 1300, y: 520 }, ground: 690, figureH: 200, stand: [860, 800, 920] },
    ],
  },
  "sirens-storm": {
    sky: [600, 20, 1550, 300],
    sea: [[0, 480, 1600, 900]],
    fires: [],
    moons: [],
    lightning: [{ x: 870, y: 300 }, { x: 1300, y: 90 }],
    whirl: [1250, 650, 230, 110],
    rim: COLD_RIM,
    spots: [
      { fx: 0.24, hero: { x: 625, y: 400 }, other: { x: 240, y: 150 }, ground: 600, figureH: 200, stand: [520, 470, 420] },
      { fx: 0.5, hero: { x: 625, y: 420 }, other: { x: 870, y: 300 }, ground: 600, figureH: 200, stand: [520, 470, 420] },
      { fx: 0.58, hero: { x: 625, y: 420 }, other: { x: 1330, y: 210 }, ground: 600, figureH: 200, stand: [520, 470, 420] },
      { fx: 0.76, hero: { x: 1100, y: 460 }, other: { x: 1340, y: 200 }, ground: 600, figureH: 200, stand: [520, 470, 420] },
    ],
  },
  homecoming: {
    sky: [450, 20, 1500, 250],
    sea: [],
    fires: [[1200, 600, 60], [1560, 605, 60], [1300, 520, 140]],
    moons: [[610, 210, 45]],
    rim: BRONZE_RIM,
    spots: [
      { fx: 0.3, hero: { x: 380, y: 440 }, other: { x: 900, y: 480 }, ground: 760, figureH: 480, stand: [140, 560, 620] },
      { fx: 0.52, hero: { x: 380, y: 440 }, other: { x: 1300, y: 470 }, ground: 700, figureH: 190, stand: [1020, 1080, 960] },
      { fx: 0.61, hero: { x: 380, y: 440 }, other: { x: 1215, y: 540 }, ground: 700, figureH: 190, stand: [1020, 1080, 960] },
      { fx: 0.7, hero: { x: 380, y: 440 }, other: { x: 1320, y: 460 }, ground: 700, figureH: 190, stand: [1020, 1080, 960] },
      { fx: 0.78, hero: { x: 380, y: 440 }, other: { x: 1400, y: 560 }, ground: 700, figureH: 190, stand: [1080, 1020, 1140] },
    ],
  },
  "pylos-oar": {
    sky: [0, 20, 1200, 220],
    sea: [[0, 300, 900, 460]],
    fires: [
      [80, 505, 38], [395, 495, 38], [495, 490, 38], [605, 495, 38], [700, 495, 38],
      [785, 520, 38], [350, 580, 42], [475, 570, 42], [575, 565, 42], [695, 555, 42],
    ],
    moons: [[300, 230, 80]],
    smoke: [{ x: 395, y: 470 }, { x: 605, y: 470 }, { x: 785, y: 495 }, { x: 475, y: 545 }],
    rim: BRONZE_RIM,
    spots: [
      { fx: 0.12, hero: { x: 220, y: 400 }, other: { x: 480, y: 520 }, ground: 630, figureH: 300, stand: [120, 60, 330] },
      { fx: 0.3, hero: { x: 220, y: 400 }, other: { x: 520, y: 520 }, ground: 630, figureH: 300, stand: [330, 120, 400] },
      { fx: 0.53, hero: { x: 760, y: 300 }, other: { x: 1070, y: 380 }, ground: 450, figureH: 120, stand: [980, 1150, 900] },
      { fx: 0.74, hero: { x: 1320, y: 380 }, other: { x: 1360, y: 170 }, ground: 560, figureH: 200, stand: [1180, 1450, 1100] },
      { fx: 0.91, hero: { x: 1320, y: 380 }, other: { x: 760, y: 280 }, ground: 560, figureH: 200, stand: [1450, 1520, 1180] },
    ],
  },
  endings: {
    sky: [600, 20, 1500, 220],
    sea: [[470, 380, 900, 560]],
    fires: [[290, 540, 30], [1580, 330, 160]],
    moons: [],
    rim: BRONZE_RIM,
    spots: [
      { fx: 0.25, hero: { x: 210, y: 520 }, other: { x: 250, y: 170 }, ground: 580, figureH: 120, stand: [330, 380, 120] },
      { fx: 0.38, hero: { x: 490, y: 520 }, other: { x: 640, y: 715 }, ground: 650, figureH: 160, stand: [600, 650, 380] },
      { fx: 0.5, hero: { x: 790, y: 500 }, other: { x: 720, y: 570 }, ground: 640, figureH: 220, stand: [690, 880, 640] },
      { fx: 0.63, hero: { x: 790, y: 500 }, other: { x: 1050, y: 640 }, ground: 640, figureH: 220, stand: [690, 640, 880] },
      { fx: 0.75, hero: { x: 1400, y: 350 }, other: { x: 1560, y: 330 }, ground: 520, figureH: 120, stand: [1250, 1300, 1180] },
      { fx: 0.82, hero: { x: 1350, y: 620 }, other: { x: 1200, y: 600 }, ground: 700, figureH: 200, stand: [1480, 1540, 1220] },
      { fx: 0.9, hero: { x: 1400, y: 360 }, other: { x: 1560, y: 330 }, ground: 520, figureH: 120, stand: [1300, 1250, 1450] },
    ],
  },
};

/** "50% 44%" → { x: 0.5, y: 0.44 } */
export function parseFocal(focal: string) {
  const [x, y] = focal.split(/\s+/).map((part) => Number.parseFloat(part) / 100);
  return { x: Number.isFinite(x) ? x : 0.5, y: Number.isFinite(y) ? y : 0.5 };
}

export function artMapFor(art: string): ArtMap {
  return ART_MAPS[art] ?? ART_MAPS.departure;
}

export function spotFor(art: string, focalX: number): ArtSpot {
  const map = artMapFor(art);
  return map.spots.reduce((best, spot) => (Math.abs(spot.fx - focalX) < Math.abs(best.fx - focalX) ? spot : best));
}

/** The image rectangle shown by `object-fit: cover` with this focal point. */
export function coverCrop(viewWidth: number, viewHeight: number, focal: { x: number; y: number }) {
  const scale = Math.max(viewWidth / ART_WIDTH, viewHeight / ART_HEIGHT);
  const width = viewWidth / scale;
  const height = viewHeight / scale;
  return {
    x: (ART_WIDTH - width) * focal.x,
    y: (ART_HEIGHT - height) * focal.y,
    width,
    height,
  };
}
