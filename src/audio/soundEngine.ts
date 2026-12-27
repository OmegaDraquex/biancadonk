import BiancadonkSound, { type BiancadonkSoundStatus } from '../../modules/biancadonk-sound';

const DEFAULT_STATUS: BiancadonkSoundStatus = {
  initialized: false,
  total: 0,
  loaded: 0,
};

class SoundEngine {
  private ready = false;

  public async init(): Promise<void> {
    if (this.ready) return;
    try {
      const status = BiancadonkSound?.preload();
      this.ready = Boolean(status?.initialized);
    } catch (err) {
      console.warn('[SoundEngine] init failed:', err);
      this.ready = false;
    }
  }

  private playKey(key: string, enabled: boolean, volume = 1.0): number {
    if (!enabled || !BiancadonkSound) return 0;
    try {
      if (!this.ready) {
        const status = BiancadonkSound.preload();
        this.ready = Boolean(status?.initialized);
      }
      return BiancadonkSound.play(key, volume);
    } catch (err) {
      console.warn(`[SoundEngine] play(${key}) failed:`, err);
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
    try {
      return BiancadonkSound?.getStatus() ?? DEFAULT_STATUS;
    } catch {
      return DEFAULT_STATUS;
    }
  }
}

export const soundEngine = new SoundEngine();
