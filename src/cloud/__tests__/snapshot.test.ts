import { describe, expect, it } from 'vitest';
import {
  bytesToBase64Url,
  decodeJwtPayload,
  parseCloudSnapshot,
  type CloudSaveSnapshot,
} from '../snapshot';

function sampleSnapshot(): CloudSaveSnapshot {
  return {
    schemaVersion: 1,
    appVersion: '2.0.0-alpha.5',
    savedAt: 1798330000000,
    summary: {
      sparks: 4200,
      collectiblesOwned: 2,
      mPersistBps: 117,
      totalAttempts: 64,
      totalCorrect: 58,
    },
    economy: {
      sparks: 4200,
      dupePityCount: 3,
      activeBoost: { bonus: 1.0, remainingQuestions: 10 },
    },
    flow: {
      surgePct: 48,
      goldenPrdN: 5,
      mRunIdx: 3,
    },
    preferences: {
      theme: 'obsidian',
      soundEnabled: true,
      hapticsEnabled: true,
    },
    collectibles: [
      {
        cardId: 'euler',
        highestTier: 2,
        countPlain: 1,
        countSilver: 1,
        countGold: 0,
        firstAcquiredAt: 1798320000000,
        lastAcquiredAt: 1798325000000,
      },
    ],
    skillStats: [
      {
        skillTag: 'add_2d_nocarr',
        attemptsCount: 12,
        recentResults: [{ ok: true, ms: 1650, clean: true }],
        recentCleanMs: [1650],
        rollingAccuracy: 1,
        rollingCleanRate: 1,
        medianMs: 1650,
        medianCleanMs: 1650,
        lastPracticedAt: 1798329000000,
        nextRetestAt: 0,
        retestStage: 0,
      },
    ],
    factMatrix: [
      {
        a: 6,
        b: 7,
        attemptsCount: 3,
        recentMs: [1800, 1500, 1400],
        recentOk: [1, 1, 1],
        medianMs: 1500,
        accuracy: 1,
        lastPracticedAt: 1798329000000,
      },
    ],
  };
}

describe('cloud snapshot & PKCE helpers', () => {
  it('round-trips a valid CloudSaveSnapshot', () => {
    const snap = sampleSnapshot();
    const parsed = parseCloudSnapshot(JSON.parse(JSON.stringify(snap)));
    expect(parsed).toEqual(snap);
  });

  it('rejects incompatible schemaVersion or malformed payloads', () => {
    expect(parseCloudSnapshot(null)).toBeNull();
    expect(parseCloudSnapshot({})).toBeNull();
    expect(parseCloudSnapshot({ ...sampleSnapshot(), schemaVersion: 99 })).toBeNull();
    expect(parseCloudSnapshot({ ...sampleSnapshot(), collectibles: 'bad' })).toBeNull();
    expect(
      parseCloudSnapshot({
        ...sampleSnapshot(),
        collectibles: [{ ...sampleSnapshot().collectibles[0], highestTier: 9 }],
      })
    ).toBeNull();
    expect(
      parseCloudSnapshot({
        ...sampleSnapshot(),
        factMatrix: [{ ...sampleSnapshot().factMatrix[0], a: 9, b: 3 }],
      })
    ).toBeNull();
  });

  it('encodes bytes to RFC 4648 base64url without padding', () => {
    // 'f', 'fo', 'foo', plus bytes that produce '+' and '/' in standard base64
    expect(bytesToBase64Url(new Uint8Array([102]))).toBe('Zg');
    expect(bytesToBase64Url(new Uint8Array([102, 111]))).toBe('Zm8');
    expect(bytesToBase64Url(new Uint8Array([102, 111, 111]))).toBe('Zm9v');
    expect(bytesToBase64Url(new Uint8Array([251, 239, 255]))).toBe('--__');
  });

  it('decodes JWT payload JSON cleanly', () => {
    const payload = { email: 'test@example.com', name: 'BDonk Player' };
    const encoded = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
    const token = `eyJhbGciOiJSUzI1NiJ9.${encoded}.sig`;
    expect(decodeJwtPayload(token)).toEqual(payload);
    expect(decodeJwtPayload('not-a-jwt')).toBeNull();
  });
});
