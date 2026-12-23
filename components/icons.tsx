// The few line icons the interface needs, drawn on one 24 × 24 grid.

const PATHS = {
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  replay: (
    <>
      <path d="M5.2 9.2A7.5 7.5 0 1 1 4.6 13" />
      <path d="M4.6 4.6v4.8h4.8" />
    </>
  ),
  lock: (
    <>
      <path d="M6.5 11h11v8.5h-11z" />
      <path d="M8.7 11V8.2a3.3 3.3 0 0 1 6.6 0V11" />
    </>
  ),
  up: <path d="M6 14.5 12 8.5l6 6" />,
} as const;

export function Icon({ name, className }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg className={className ? `icon ${className}` : "icon"} viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
