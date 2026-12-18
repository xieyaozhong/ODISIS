// What the player has discovered across every voyage: endings reached, crew
// met, best trial results. Kept apart from the voyage save so restarting a
// voyage never wipes it.

export const CODEX_KEY = "odisis-codex-v1";
export const CODEX_EVENT = "odisis:codex";

export type CrewRecord = "met" | "lost";

export type Codex = {
  endings: Record<string, { first: string; count: number }>;
  crew: Record<string, CrewRecord>;
  trials: Record<string, number>;
  voyages: number;
  /** "<voyage>:<ending>" of the last ending logged, so a reload never counts twice. */
  lastEnding: string;
};

export function emptyCodex(): Codex {
  return { endings: {}, crew: {}, trials: {}, voyages: 0, lastEnding: "" };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseCodex(raw: string | null): Codex {
  const codex = emptyCodex();
  if (!raw) return codex;
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value)) return codex;
    if (isRecord(value.endings)) {
      for (const [id, entry] of Object.entries(value.endings)) {
        if (isRecord(entry) && typeof entry.first === "string" && typeof entry.count === "number") {
          codex.endings[id] = { first: entry.first, count: Math.max(1, Math.floor(entry.count)) };
        }
      }
    }
    if (isRecord(value.crew)) {
      for (const [id, entry] of Object.entries(value.crew)) {
        if (entry === "met" || entry === "lost") codex.crew[id] = entry;
      }
    }
    if (isRecord(value.trials)) {
      for (const [id, entry] of Object.entries(value.trials)) {
        if (typeof entry === "number") codex.trials[id] = Math.max(0, Math.min(3, Math.floor(entry)));
      }
    }
    if (typeof value.voyages === "number") codex.voyages = Math.max(0, Math.floor(value.voyages));
    if (typeof value.lastEnding === "string") codex.lastEnding = value.lastEnding;
  } catch {
    return emptyCodex();
  }
  return codex;
}

export function readCodex(): Codex {
  try {
    return parseCodex(window.localStorage.getItem(CODEX_KEY));
  } catch {
    return emptyCodex();
  }
}

function writeCodex(codex: Codex) {
  try {
    window.localStorage.setItem(CODEX_KEY, JSON.stringify(codex));
  } catch {
    // The gallery is a nicety; the voyage continues without it.
  }
  window.dispatchEvent(new Event(CODEX_EVENT));
}

export function updateCodex(change: (codex: Codex) => boolean) {
  const codex = readCodex();
  if (change(codex)) writeCodex(codex);
}

export function withEnding(codex: Codex, endingId: string, date: string) {
  const signature = `${codex.voyages}:${endingId}`;
  if (codex.lastEnding === signature) return false;
  codex.lastEnding = signature;
  const entry = codex.endings[endingId];
  codex.endings[endingId] = entry ? { first: entry.first, count: entry.count + 1 } : { first: date, count: 1 };
  return true;
}

/** Merge a voyage's roster: anyone who has been aboard is "met"; the dead stay remembered. */
export function withCrew(codex: Codex, roster: Record<string, string>) {
  let changed = false;
  for (const [id, status] of Object.entries(roster)) {
    if (status === "dead" && codex.crew[id] !== "lost") {
      codex.crew[id] = "lost";
      changed = true;
    } else if ((status === "aboard" || status === "departed") && !codex.crew[id]) {
      codex.crew[id] = "met";
      changed = true;
    }
  }
  return changed;
}

export function withTrial(codex: Codex, trialId: string, stars: number) {
  if ((codex.trials[trialId] ?? -1) >= stars) return false;
  codex.trials[trialId] = stars;
  return true;
}
