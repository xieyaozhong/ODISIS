"""Builds the sound sheet of the score: public/audio/score.mp3 + components/score-samples.ts

Every sound is synthesised by scripts/instruments.c (no recordings), then laid
end to end in one compressed file that the game cuts up again after decoding.

    pip install numpy scipy && python3 scripts/build-score.py

Needs gcc and ffmpeg. The first thing in the file is a click: decoders add
different amounts of silence at the start, and the click tells the game how much.
"""
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from scipy.signal import fftconvolve, lfilter

ROOT = Path(__file__).resolve().parent.parent
RATE = 44100
GAP = 0.07

# name: (pitches, seconds kept, kind, loudness in dB)
#   bed    – steady ensemble, looped with a long blend
#   line   – one singer or reed: keeps its attack, loops on matching vibrato
#   strike – plays once
SHEET = {
    "celli": ([33, 38, 43, 48], 4.6, "bed"),
    "violas": ([55, 60, 65, 70, 75], 3.8, "bed"),
    "men": ([38, 43, 48, 53, 58], 4.2, "bed"),
    "menopen": ([45, 50, 55, 60], 3.4, "bed"),
    "women": ([62, 67, 72, 77], 3.6, "bed"),
    "hum": ([57, 62, 67, 72], 3.6, "bed"),
    "solo": ([62, 66, 70, 74, 78], 4.2, "line"),
    "reed": ([56, 60, 64, 68, 72, 76], 4.0, "line"),
    "marcato": ([36, 43, 48, 53, 58], 0.8, "strike"),
    "chant": ([45, 50], 1.0, "strike"),
    "drum": ([29, 29], 2.3, "strike"),
    "drumsoft": ([29, 29], 1.9, "strike"),
    "tom": ([41, 41], 0.95, "strike"),
    "dum": ([48, 48], 0.75, "strike"),
    "tek": ([62, 62], 0.3, "strike"),
    "gong": ([38], 6.0, "strike"),
    "bow": ([26, 38], 4.4, "strike"),
    "lyre": ([50, 59, 68, 77], 2.5, "strike"),
}


def loudness(x):
    """Loudness as the ear weighs it (ITU-R BS.1770 pre-filter), in dB."""
    a = lfilter([1.5308412300498355, -2.6509799951536985, 1.1690790799210682], [1, -1.6636551132560204, 0.7125954280732254], x)
    a = lfilter([1, -2, 1], [1, -1.9891696736297957, 0.9891990357870394], a)
    return 10 * np.log10(np.mean(a**2) + 1e-12)


def matching_loop(x, fade):
    """Two places where the vibrato and the wave itself agree."""
    n = int(fade * RATE)
    first, last = int(3.0 * RATE), len(x) - 200
    best = (-2, 0, 0)
    for a in range(int(1.4 * RATE), int(2.2 * RATE), 400):
        piece = x[a - n : a + n]
        zone = x[first - n : last]
        dot = fftconvolve(zone, piece[::-1], mode="valid")
        energy = np.sqrt(np.convolve(zone**2, np.ones(len(piece)), mode="valid") * np.sum(piece**2)) + 1e-9
        k = int(np.argmax(dot / energy))
        if dot[k] / energy[k] > best[0]:
            best = (dot[k] / energy[k], a, first + k)
    return best


def main():
    sheet, spans, cursor = [], {}, 0.0

    def lay(x):
        nonlocal cursor
        at = cursor
        sheet.append(x)
        sheet.append(np.zeros(int(GAP * RATE)))
        cursor += (len(x) + int(GAP * RATE)) / RATE
        return at

    marker = np.zeros(int(0.3 * RATE))
    click = int(0.05 * RATE)
    marker[click - 1 : click + 2] = [0.45, 0.9, 0.45]
    lay(marker)

    with tempfile.TemporaryDirectory() as tmp:
        program = f"{tmp}/instruments"
        subprocess.run(["gcc", "-O3", "-march=native", "-ffast-math", "-o", program, str(ROOT / "scripts/instruments.c"), "-lm"], check=True)
        for name, (pitches, seconds, kind) in SHEET.items():
            notes = []
            for index, midi in enumerate(pitches):
                skip = 1.3 if kind == "bed" else 0
                out = f"{tmp}/note.f32"
                subprocess.run([program, name, str(midi), str(seconds + skip), str(3 + index * 7), out], check=True)
                notes.append((midi, np.fromfile(out, np.float32).astype(float)[int(skip * RATE) :]))
            # Even loudness across an instrument, as loud as its peaks allow.
            if kind != "strike":
                notes = [(midi, x * 10 ** (-(loudness(x) + 20) / 20)) for midi, x in notes]
            top = max(np.abs(x).max() for _, x in notes)
            spans[name] = []
            for midi, x in notes:
                x = x * 0.86 / top
                span = {"midi": midi}
                if kind == "strike":
                    edge = int(0.08 * RATE)
                    x[-edge:] *= np.linspace(1, 0, edge) ** 2
                elif kind == "bed":
                    span |= {"loop": [0.5, round(len(x) / RATE, 4)], "fade": 0.5}
                else:
                    score, a, b = matching_loop(x, 0.03)
                    x = x[: b + int(0.02 * RATE)]
                    span |= {"loop": [round(a / RATE, 5), round(b / RATE, 5)], "fade": 0.06}
                    print(f"  {name} {midi}: loop {a / RATE:.2f}–{b / RATE:.2f} s, match {score:.3f}")
                    edge = int(0.004 * RATE)
                    x[:edge] *= np.linspace(0, 1, edge)
                at = lay(x)
                spans[name].append({"midi": span.pop("midi"), "at": round(at - click / RATE, 4), "length": round(len(x) / RATE, 4), **span})

        whole = np.concatenate(sheet)
        raw = f"{tmp}/sheet.f32"
        whole.astype(np.float32).tofile(raw)
        target = ROOT / "public/audio/score.mp3"
        target.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", raw,
             "-ar", "32000", "-c:a", "libmp3lame", "-q:a", "4", "-map_metadata", "-1", "-write_id3v2", "0", str(target)],
            check=True,
        )

    rows = ",\n".join(
        f"  {name}: [\n" + "".join(f"    {json.dumps(span)},\n" for span in items) + "  ]" for name, items in spans.items()
    )
    names = " | ".join(f'"{name}"' for name in spans)
    (ROOT / "components/score-samples.ts").write_text(
        "// Generated by scripts/build-score.py — where each sound lies in public/audio/score.mp3.\n"
        "// Times are in seconds, counted from the click at the start of the file.\n\n"
        f"export type SampleName =\n  {names};\n\n"
        "export type SampleSpan = {\n  midi: number;\n  at: number;\n  length: number;\n"
        "  /** Sustained sounds: the stretch to repeat, and how long its ends blend. */\n"
        "  loop?: number[];\n  fade?: number;\n};\n\n"
        f'export const SCORE_FILE = "audio/score.mp3";\nexport const SCORE_SECONDS = {cursor:.2f};\n\n'
        f"export const SCORE_SAMPLES: Record<SampleName, readonly SampleSpan[]> = {{\n{rows},\n}};\n"
    )
    print(f"{cursor:.1f} s of sound, {target.stat().st_size / 1000:.0f} kB")


if __name__ == "__main__":
    main()
