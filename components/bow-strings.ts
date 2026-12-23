// The line under each choice is a bowstring. It bends while a finger or the
// mouse holds the choice, and twangs when let go, in time with the sound.
// Plain DOM and one path attribute: nothing here goes through React.

/** How long the string is heard and seen before the page moves on. */
export const STRING_MS = 300;

const REST = 14;
const PULL = 9;

type StringState = { x: number; bend: number; frame: number };

const strings = new WeakMap<SVGPathElement, StringState>();

function shape(path: SVGPathElement, state: StringState) {
  path.setAttribute("d", `M0 ${REST} Q ${state.x.toFixed(1)} ${(REST + state.bend * 2).toFixed(2)} 100 ${REST}`);
}

function stringOf(button: Element | null | undefined) {
  const path = button?.querySelector<SVGPathElement>(".bowstring path");
  if (!path) return null;
  let state = strings.get(path);
  if (!state) {
    state = { x: 50, bend: 0, frame: 0 };
    strings.set(path, state);
  }
  return { path, state };
}

function animate(path: SVGPathElement, state: StringState, ms: number, bendAt: (k: number) => number) {
  cancelAnimationFrame(state.frame);
  const start = performance.now();
  const tick = (now: number) => {
    const k = Math.min(1, (now - start) / ms);
    state.bend = bendAt(k);
    shape(path, state);
    if (k < 1) state.frame = requestAnimationFrame(tick);
  };
  state.frame = requestAnimationFrame(tick);
}

const choiceButton = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLButtonElement>("button:not(:disabled)") : null);

const stillness = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Finger down: the string bends toward it. */
export function pullString(target: EventTarget | null, clientX: number) {
  const button = choiceButton(target);
  const string = stringOf(button);
  if (!button || !string || stillness()) return;
  const box = button.getBoundingClientRect();
  string.state.x = Math.max(12, Math.min(88, ((clientX - box.left) / Math.max(1, box.width)) * 100));
  const from = string.state.bend;
  animate(string.path, string.state, 110, (k) => from + (PULL - from) * (1 - (1 - k) ** 2));
}

/** The finger slid away without choosing. */
export function easeString(target: EventTarget | null) {
  const string = stringOf(choiceButton(target));
  if (!string || string.state.bend === 0) return;
  const from = string.state.bend;
  animate(string.path, string.state, 160, (k) => from * (1 - k));
}

/** The choice is made: the string lets go and rings. */
export function releaseString(target: EventTarget | null) {
  const button = choiceButton(target);
  const string = stringOf(button);
  if (!button) return;
  button.dataset.released = "";
  const group = button.closest<HTMLElement>(".choices");
  if (group) group.dataset.released = "";
  if (!string || stillness()) return;
  const from = string.state.bend || PULL;
  // a dying oscillation, quick at first like the plucked note
  animate(string.path, string.state, 620, (k) => from * Math.cos(k * Math.PI * 13) * Math.exp(-k * 4.2) * (1 - k));
}
