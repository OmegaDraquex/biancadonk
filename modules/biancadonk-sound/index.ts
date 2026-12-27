import { requireOptionalNativeModule } from 'expo-modules-core';

export interface BiancadonkSoundStatus {
  initialized: boolean;
  total: number;
  loaded: number;
}

export interface BiancadonkSoundNative {
  preload(): BiancadonkSoundStatus;
  play(key: string, volume: number): number;
  getStatus(): BiancadonkSoundStatus;
}

const BiancadonkSound =
  requireOptionalNativeModule<BiancadonkSoundNative>('BiancadonkSound');

export default BiancadonkSound;
