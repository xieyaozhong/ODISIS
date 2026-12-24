// The stonework of the memorial at the end of a voyage: a gable with an
// empty ship on the waves, a key pattern, and one oil lamp for each person
// who did not come home. The names between them are ordinary text.

import type { CSSProperties } from "react";

const PETAL = "M0 0C-3.600-9-4.600-20 0-30 4.600-20 3.600-9 0 0Z";
const KEY = "M0 17H24M4 17V1H20V13H10V7H15";
const EGG = "M1 0V3C1 8 4.600 9.600 8 9.600S15 8 15 3V0M16 1V9";
const WAVE =
  "M0 12v-1.200c5.500 0 6.200-9.800 13.200-9.800 5.300 0 7.200 4.700 4.500 7-1.900 1.600-4.900.5-4.600-1.700.2-1.400 1.900-1.900 2.700-.8";

function Palmette({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path className="stele-dark" d="M-15 5C-22-14-13-31 0-36 13-31 22-14 15 5Z" />
      {[-70, -47, -24, 0, 24, 47, 70].map((angle) => (
        <path key={angle} d={PETAL} transform={`rotate(${angle}) scale(${1 - Math.abs(angle) / 175})`} />
      ))}
      <path d="M-15 5H15M-4 2C-9 5-15 1-12.500-3.500-10.500-6.500-6.500-4-8.500-1.500M4 2C9 5 15 1 12.500-3.500 10.500-6.500 6.500-4 8.500-1.500" />
    </g>
  );
}

function Capital({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 208)`}>
      <path className="stele-dark" d="M-29 0H29V6H-29ZM-26 6H26C25 13 22 17 20 18H-20C-22 17-25 13-26 6ZM-21 18H21V24H-21Z" />
      <path d="M-29 6H29M-26 6C-25 13-22 17-20 18H20C22 17 25 13 26 6M-21 18V24M21 18V24" />
    </g>
  );
}

export function SteleGable() {
  return (
    <svg className="memorial-stele__gable" viewBox="0 0 700 232" aria-hidden="true">
      <Palmette transform="translate(350 48) scale(1.05)" />
      <Palmette transform="translate(27 153) rotate(-16) scale(.74)" />
      <Palmette transform="translate(673 153) rotate(16) scale(.74)" />
      <path d="M10 158 350 50 690 158V172H10ZM51 158 350 63 649 158M70 158 350 69 630 158" />
      {Array.from({ length: 41 }, (_, index) => (
        <path key={index} className="stele-faint" d={EGG} transform={`translate(${22 + index * 16} 160)`} />
      ))}
      <path d="M34 172V208H666V172M34 177H666M34 201H666" />
      {Array.from({ length: 26 }, (_, index) => (
        <path key={index} d={KEY} transform={`translate(${38 + index * 24} 180)`} />
      ))}
      <Capital x={65} />
      <Capital x={635} />
      <g transform="translate(306 86) scale(1.9)">
        <path className="stele-dark" d="M3.600 9.200C2 11.600 2.600 15.400 5.600 18.200c1.500 1.400 3.200 2 5.400 2h22.500c3.300 0 5.600-1.500 7-4.300l1.900-4.600c.4-1 1.800-.8 1.700.4-.2 6.500-3.600 13.300-10.900 15.100H13C7 26 2.700 21.500 1.800 15.600c-.5-3.200-.2-5.600 1-7.200.9-1.200 2.400.1.800.8ZM21.300 1.600h1.700v18.600h-1.700zM11.400 3.200h21.300c1.700 4.600 1.700 9.200 0 13.800-7 1-14.200 1-21.300 0 1.900-4.600 1.900-9.200 0-13.800Z" />
        <path className="stele-faint" d="M16.500 3.400C18 8 18 12 16.500 17.400M27.700 3.400C26.200 8 26.200 12 27.700 17.400" />
      </g>
      {Array.from({ length: 16 }, (_, index) => (
        <path key={index} className="stele-wave" d={WAVE} transform={`translate(${142 + index * 26} 137) scale(1.18)`} />
      ))}
    </svg>
  );
}

/** One lamp for each name. */
export function SteleLamps({ count }: { count: number }) {
  return (
    <div className="memorial-stele__lamps" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <svg key={index} viewBox="0 0 40 34" style={{ "--flicker": `${-(index * 0.73) % 2.6}s` } as CSSProperties}>
          <path className="lamp-flame" d="M31 19.500C27.400 16 28.400 11.500 31 6.500 33.600 11.500 34.600 16 31 19.500Z" />
          <path className="lamp-bowl" d="M3 22C3 27.500 8 31 14.500 31S26 27.500 27.500 23.500L32.500 21 31 19.300C25 20.800 8 19.600 3 22ZM4.500 23.500C.500 22.500.300 17.500 3.500 17.500 6 17.500 6.200 20 5 21M9 31.500H20" />
        </svg>
      ))}
    </div>
  );
}
