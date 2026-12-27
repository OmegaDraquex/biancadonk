export interface BiancadonkSoundStatus {
  initialized: boolean;
  total: number;
  loaded: number;
}

const SOUND_FILES: Record<string, string> = {
  note_0: './sfx/bd_note_0.wav',
  note_1: './sfx/bd_note_1.wav',
  note_2: './sfx/bd_note_2.wav',
  note_3: './sfx/bd_note_3.wav',
  note_4: './sfx/bd_note_4.wav',
  note_5: './sfx/bd_note_5.wav',
  note_6: './sfx/bd_note_6.wav',
  note_7: './sfx/bd_note_7.wav',
  note_8: './sfx/bd_note_8.wav',
  note_9: './sfx/bd_note_9.wav',
  note_10: './sfx/bd_note_10.wav',
  note_11: './sfx/bd_note_11.wav',
  blitz: './sfx/bd_blitz.wav',
  capsule: './sfx/bd_capsule.wav',
  miss: './sfx/bd_miss.wav',
};

const ALL_KEYS = Object.keys(SOUND_FILES);

/**
 * Web Audio API engine matching the Android SoundPool Lo-Fi Rhodes Shepard Loop:
 *   - Uses relative ./sfx/bd_*.wav URLs (works at / and any subpath like /biancadonk/)
 *   - Unlocks AudioContext on first user gesture for iOS Safari
 *   - Applies ±1.2% organic playbackRate jitter for musical warmth
 */
class WebSoundEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<AudioBuffer | null>>();
  private initialized = false;
  private unlockBound = false;
  private streamCounter = 1;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      this.ctx = new AudioCtx();
      this.bindUnlockListeners();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private bindUnlockListeners(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      const ctx = this.ctx;
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (ctx && ctx.state === 'running') {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('touchstart', unlock);
        window.removeEventListener('keydown', unlock);
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private loadBuffer(key: string): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(key);
    if (cached) return Promise.resolve(cached);
    const inflight = this.loading.get(key);
    if (inflight) return inflight;

    const url = SOUND_FILES[key];
    const ctx = this.ensureContext();
    if (!url || !ctx) return Promise.resolve(null);

    const promise = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((data) => (data ? ctx.decodeAudioData(data.slice(0)) : null))
      .then((buf) => {
        if (buf) this.buffers.set(key, buf);
        this.loading.delete(key);
        return buf;
      })
      .catch(() => {
        this.loading.delete(key);
        return null;
      });

    this.loading.set(key, promise);
    return promise;
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Warm up all 15 buffers in the background without blocking first render
    void Promise.all(ALL_KEYS.map((k) => this.loadBuffer(k)));
  }

  private playKey(key: string, enabled: boolean, volume = 1.0): number {
    if (!enabled) return 0;
    const ctx = this.ensureContext();
    if (!ctx) return 0;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const buf = this.buffers.get(key);
    if (!buf) {
      void this.loadBuffer(key);
      return 0;
    }

    try {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buf;
      src.playbackRate.value = 0.988 + Math.random() * 0.024;
      gain.gain.value = Math.max(0, Math.min(1, volume));
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      return this.streamCounter++;
    } catch {
      return 0;
    }
  }

  public playNote(index: number, enabled: boolean): number {
    const wrapped = ((Math.floor(index) % 12) + 12) % 12;
    return this.playKey(`note_${wrapped}`, enabled, 1.0);
  }

  public playBlitz(enabled: boolean): number {
    return this.playKey('blitz', enabled, 1.0);
  }

  public playCapsule(enabled: boolean): number {
    return this.playKey('capsule', enabled, 1.0);
  }

  public playMiss(enabled: boolean): number {
    return this.playKey('miss', enabled, 0.9);
  }

  public playTest(): number {
    return this.playKey('capsule', true, 1.0);
  }

  public getStatus(): BiancadonkSoundStatus {
    return {
      initialized: this.initialized,
      total: ALL_KEYS.length,
      loaded: this.buffers.size,
    };
  }
}

export const soundEngine = new WebSoundEngine();
