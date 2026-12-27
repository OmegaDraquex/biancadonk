"""Synthesizes warm 12-tone C4-B4 Lo-Fi Rhodes Shepard Loop 48 kHz mono 16-bit PCM WAV assets."""
import math
import os
import struct
import wave

SAMPLE_RATE = 48000
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(
    ROOT_DIR,
    "modules",
    "biancadonk-sound",
    "android",
    "src",
    "main",
    "res",
    "raw",
)
os.makedirs(OUT_DIR, exist_ok=True)


def one_pole_lowpass(buf: list[float], cutoff_hz: float) -> list[float]:
    rc = 1.0 / (2.0 * math.pi * cutoff_hz)
    dt = 1.0 / SAMPLE_RATE
    alpha = dt / (rc + dt)
    y = 0.0
    out = [0.0] * len(buf)
    for i, x in enumerate(buf):
        y = y + alpha * (x - y)
        out[i] = y
    return out


def normalize_soft(buf: list[float], target_peak: float = 0.85) -> list[float]:
    peak = max((abs(x) for x in buf), default=0.0)
    if peak > target_peak and peak > 0.0:
        scale = target_peak / peak
        return [x * scale for x in buf]
    return buf


def add_room_reflection(buf: list[float], delay_ms: float = 52.0, gain: float = 0.16) -> list[float]:
    d1 = int((delay_ms / 1000.0) * SAMPLE_RATE)
    d2 = int(((delay_ms * 1.65) / 1000.0) * SAMPLE_RATE)
    out = [0.0] * (len(buf) + d2)
    for i, x in enumerate(buf):
        out[i] = x
    wet = one_pole_lowpass(buf, 1800.0)
    for i, w in enumerate(wet):
        out[i + d1] += w * gain
        out[i + d2] += w * (gain * 0.45)
    return out


def write_wav(filename: str, samples: list[float]) -> tuple[int, float, float]:
    path = os.path.join(OUT_DIR, filename)
    peak = max((abs(s) for s in samples), default=0.0)
    rms = math.sqrt(sum(s * s for s in samples) / max(1, len(samples)))
    with wave.open(path, "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for s in samples:
            clamped = max(-1.0, min(1.0, s))
            frames.extend(struct.pack("<h", int(clamped * 32767)))
        wf.writeframes(bytes(frames))
    return os.path.getsize(path), peak, rms


def synth_rhodes_layer(freq: float, duration: float = 0.44, volume: float = 0.52) -> list[float]:
    """Single Rhodes voice with proportional chorus detune for clean low & high octave stacks."""
    n = int(SAMPLE_RATE * duration)
    raw = [0.0] * n
    detune = min(1.6, max(0.35, freq * 0.0042))
    for i in range(n):
        t = i / SAMPLE_RATE
        att = 1.0 - math.exp(-t / 0.008)
        env = att * math.exp(-t * 5.8)
        s1 = math.sin(2.0 * math.pi * (freq - detune) * t)
        s2 = math.sin(2.0 * math.pi * (freq + detune) * t)
        tine = 0.22 * math.sin(2.0 * math.pi * (freq * 2.0) * t) * math.exp(-t * 16.0)
        bell = 0.05 * math.sin(2.0 * math.pi * (freq * 4.0) * t) * math.exp(-t * 38.0)
        raw[i] = volume * env * (0.5 * (s1 + s2) + tine + bell)
    return raw


def synth_shepard_note(freq: float, duration: float = 0.44, volume: float = 0.52) -> list[float]:
    """Gaussian-weighted multi-octave Rhodes stack centered on C4 (261.63 Hz, sigma=0.85 oct)."""
    center_hz = 261.63
    sigma_oct = 0.85
    n = int(SAMPLE_RATE * duration)
    acc = [0.0] * n
    weights: list[tuple[float, float]] = []
    total_w = 0.0
    for oct_shift in (-2, -1, 0, 1, 2):
        f = freq * (2.0 ** oct_shift)
        if f < 55.0 or f > 2200.0:
            continue
        d_oct = math.log2(f / center_hz)
        w = math.exp(-0.5 * (d_oct / sigma_oct) ** 2)
        weights.append((f, w))
        total_w += w
    for f, w in weights:
        part = synth_rhodes_layer(f, duration, (volume * w) / (total_w or 1.0))
        for i in range(n):
            acc[i] += part[i]
    with_room = add_room_reflection(acc, 52.0, 0.16)
    filtered = one_pole_lowpass(with_room, 3000.0)
    return normalize_soft(filtered, 0.76)


def synth_arpeggio(
    freqs: list[float],
    note_dur: float,
    note_vol: float,
    step_sec: float,
    tail_sec: float,
    mix_gain: float = 0.72,
) -> list[float]:
    total = int(SAMPLE_RATE * (step_sec * (len(freqs) - 1) + tail_sec + 0.14))
    buf = [0.0] * total
    for idx, f in enumerate(freqs):
        note = synth_shepard_note(f, duration=note_dur, volume=note_vol)
        start = int(idx * step_sec * SAMPLE_RATE)
        end = min(total, start + len(note))
        for i in range(start, end):
            buf[i] += note[i - start] * mix_gain
    return normalize_soft(buf, 0.85)


def synth_miss_thud(
    start_hz: float = 145.0,
    end_hz: float = 88.0,
    duration: float = 0.21,
    volume: float = 0.52,
) -> list[float]:
    """Soft, mellow low wooden thud on misses."""
    n = int(SAMPLE_RATE * duration)
    out = [0.0] * n
    phase = 0.0
    for i in range(n):
        t = i / SAMPLE_RATE
        f = start_hz - (start_hz - end_hz) * ((t / duration) ** 0.75)
        phase += (2.0 * math.pi * f) / SAMPLE_RATE
        att = min(1.0, t / 0.004)
        dec = math.exp(-t * 18.0)
        out[i] = volume * att * dec * (math.sin(phase) + 0.2 * math.sin(2.0 * phase) * math.exp(-t * 34.0))
    return normalize_soft(one_pole_lowpass(out, 750.0), 0.72)


def gain_match_peak(buf: list[float], target_peak: float) -> list[float]:
    peak = max((abs(x) for x in buf), default=0.0)
    if peak > 0.0:
        scale = target_peak / peak
        return [x * scale for x in buf]
    return buf


def main() -> None:
    # 12-tone equal-tempered chromatic scale C4-B4 (Shepard Loop)
    freqs = [261.63, 277.18, 293.66, 311.13, 329.63, 349.23, 369.99, 392.00, 415.30, 440.00, 466.16, 493.88]
    names = ["C4", "C#4", "D4", "Eb4", "E4", "F4", "F#4", "G4", "G#4", "A4", "Bb4", "B4"]
    total_bytes = 0

    def emit(filename: str, samples: list[float], label: str = "") -> None:
        nonlocal total_bytes
        sz, peak, rms = write_wav(filename, samples)
        total_bytes += sz
        p_db = 20.0 * math.log10(max(1e-9, peak))
        r_db = 20.0 * math.log10(max(1e-9, rms))
        tag = f" ({label})" if label else ""
        print(f"{filename:16s} {sz:6d} B  peak={peak:.3f} ({p_db:5.1f} dBFS)  rms={rms:.3f} ({r_db:5.1f} dBFS){tag}")

    for i, (f, nm) in enumerate(zip(freqs, names)):
        emit(f"bd_note_{i}.wav", gain_match_peak(synth_shepard_note(f, duration=0.44, volume=0.52), 0.56), nm)

    # BLITZ warm Shepard Cmaj7 arpeggio (C4-E4-G4-B4)
    emit(
        "bd_blitz.wav",
        gain_match_peak(
            synth_arpeggio([261.63, 329.63, 392.00, 493.88], note_dur=0.56, note_vol=0.46, step_sec=0.08, tail_sec=0.62),
            0.62,
        ),
        "Cmaj7",
    )

    # Capsule warm Shepard Gmaj7 arpeggio (G4-B4-D5-F#5)
    emit(
        "bd_capsule.wav",
        gain_match_peak(
            synth_arpeggio([392.00, 493.88, 587.33, 739.99], note_dur=0.64, note_vol=0.46, step_sec=0.095, tail_sec=0.70),
            0.62,
        ),
        "Gmaj7",
    )

    # Mellow low wooden thud on misses
    emit("bd_miss.wav", synth_miss_thud(145.0, 88.0, 0.21, 0.52), "miss")

    print(f"TOTAL AUDIO BYTES: {total_bytes} ({total_bytes / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
