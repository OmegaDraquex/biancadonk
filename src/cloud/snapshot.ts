import type { PersistedFlowFields } from '@/engine/flowDirector';
import type {
  ActiveBoost,
  CollectibleTier,
  OwnedCollectible,
  SkillStat,
} from '@/engine/types';
import type { ThemeName } from '@/theme/tokens';

export const CLOUD_SNAPSHOT_VERSION = 1;

export interface CloudSaveSummary {
  sparks: number;
  collectiblesOwned: number;
  mPersistBps: number;
  totalAttempts: number;
  totalCorrect: number;
}

export interface FactMatrixSnapshotRow {
  a: number;
  b: number;
  attemptsCount: number;
  recentMs: number[];
  recentOk: number[];
  medianMs: number;
  accuracy: number;
  lastPracticedAt: number;
}

export interface CloudPreferences {
  theme: ThemeName;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export interface CloudSaveSnapshot {
  schemaVersion: 1;
  appVersion: string;
  savedAt: number;
  summary: CloudSaveSummary;
  economy: {
    sparks: number;
    dupePityCount: number;
    activeBoost: ActiveBoost | null;
  };
  flow: PersistedFlowFields;
  preferences: CloudPreferences;
  collectibles: OwnedCollectible[];
  skillStats: SkillStat[];
  factMatrix: FactMatrixSnapshotRow[];
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isValidTheme(v: unknown): v is ThemeName {
  return v === 'obsidian' || v === 'light' || v === 'monochrome';
}

function isValidTier(v: unknown): v is CollectibleTier {
  return v === 1 || v === 2 || v === 3;
}

function isValidActiveBoost(v: unknown): v is ActiveBoost {
  if (!v || typeof v !== 'object') return false;
  const b = v as Record<string, unknown>;
  return (
    isFiniteNum(b.bonus) &&
    b.bonus >= 0 &&
    isFiniteNum(b.remainingQuestions) &&
    b.remainingQuestions >= 0
  );
}

/**
 * Validates and normalizes an untrusted JSON payload into a CloudSaveSnapshot.
 * Returns null if the payload is corrupted, missing required fields, or incompatible.
 */
export function parseCloudSnapshot(raw: unknown): CloudSaveSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;

  if (o.schemaVersion !== CLOUD_SNAPSHOT_VERSION) return null;
  if (typeof o.appVersion !== 'string') return null;
  if (!isFiniteNum(o.savedAt) || o.savedAt <= 0) return null;

  const summary = o.summary as Record<string, unknown> | undefined;
  const economy = o.economy as Record<string, unknown> | undefined;
  const flow = o.flow as Record<string, unknown> | undefined;
  const prefs = o.preferences as Record<string, unknown> | undefined;

  if (!summary || !economy || !flow || !prefs) return null;
  if (
    !isFiniteNum(summary.sparks) ||
    !isFiniteNum(summary.collectiblesOwned) ||
    !isFiniteNum(summary.mPersistBps) ||
    !isFiniteNum(summary.totalAttempts) ||
    !isFiniteNum(summary.totalCorrect)
  ) {
    return null;
  }

  if (!isFiniteNum(economy.sparks) || economy.sparks < 0) return null;
  if (!isFiniteNum(economy.dupePityCount) || economy.dupePityCount < 0) return null;
  const activeBoost =
    economy.activeBoost == null
      ? null
      : isValidActiveBoost(economy.activeBoost)
        ? economy.activeBoost
        : null;

  if (
    !isFiniteNum(flow.surgePct) ||
    !isFiniteNum(flow.goldenPrdN) ||
    !isFiniteNum(flow.mRunIdx)
  ) {
    return null;
  }

  if (
    !isValidTheme(prefs.theme) ||
    typeof prefs.soundEnabled !== 'boolean' ||
    typeof prefs.hapticsEnabled !== 'boolean'
  ) {
    return null;
  }

  if (!Array.isArray(o.collectibles) || !Array.isArray(o.skillStats) || !Array.isArray(o.factMatrix)) {
    return null;
  }

  const collectibles: OwnedCollectible[] = [];
  for (const item of o.collectibles) {
    if (!item || typeof item !== 'object') return null;
    const c = item as Record<string, unknown>;
    if (
      typeof c.cardId !== 'string' ||
      !isValidTier(c.highestTier) ||
      !isFiniteNum(c.countPlain) ||
      !isFiniteNum(c.countSilver) ||
      !isFiniteNum(c.countGold) ||
      !isFiniteNum(c.firstAcquiredAt) ||
      !isFiniteNum(c.lastAcquiredAt)
    ) {
      return null;
    }
    collectibles.push({
      cardId: c.cardId,
      highestTier: c.highestTier,
      countPlain: Math.max(0, Math.floor(c.countPlain)),
      countSilver: Math.max(0, Math.floor(c.countSilver)),
      countGold: Math.max(0, Math.floor(c.countGold)),
      firstAcquiredAt: Math.floor(c.firstAcquiredAt),
      lastAcquiredAt: Math.floor(c.lastAcquiredAt),
    });
  }

  const skillStats: SkillStat[] = [];
  for (const item of o.skillStats) {
    if (!item || typeof item !== 'object') return null;
    const s = item as Record<string, unknown>;
    if (
      typeof s.skillTag !== 'string' ||
      !isFiniteNum(s.attemptsCount) ||
      !Array.isArray(s.recentResults) ||
      !Array.isArray(s.recentCleanMs) ||
      !isFiniteNum(s.rollingAccuracy) ||
      !isFiniteNum(s.rollingCleanRate) ||
      !isFiniteNum(s.medianMs) ||
      !isFiniteNum(s.medianCleanMs) ||
      !isFiniteNum(s.lastPracticedAt)
    ) {
      return null;
    }
    skillStats.push({
      skillTag: s.skillTag as SkillStat['skillTag'],
      attemptsCount: Math.max(0, Math.floor(s.attemptsCount)),
      recentResults: s.recentResults as SkillStat['recentResults'],
      recentCleanMs: (s.recentCleanMs as unknown[]).filter(isFiniteNum),
      rollingAccuracy: s.rollingAccuracy,
      rollingCleanRate: s.rollingCleanRate,
      medianMs: Math.round(s.medianMs),
      medianCleanMs: Math.round(s.medianCleanMs),
      lastPracticedAt: Math.floor(s.lastPracticedAt),
      nextRetestAt: isFiniteNum(s.nextRetestAt) ? Math.floor(s.nextRetestAt) : 0,
      retestStage: isFiniteNum(s.retestStage) ? Math.floor(s.retestStage) : 0,
    });
  }

  const factMatrix: FactMatrixSnapshotRow[] = [];
  for (const item of o.factMatrix) {
    if (!item || typeof item !== 'object') return null;
    const f = item as Record<string, unknown>;
    if (
      !isFiniteNum(f.a) ||
      !isFiniteNum(f.b) ||
      f.a < 2 ||
      f.b > 12 ||
      f.a > f.b ||
      !isFiniteNum(f.attemptsCount) ||
      !Array.isArray(f.recentMs) ||
      !Array.isArray(f.recentOk) ||
      !isFiniteNum(f.medianMs) ||
      !isFiniteNum(f.accuracy) ||
      !isFiniteNum(f.lastPracticedAt)
    ) {
      return null;
    }
    factMatrix.push({
      a: Math.floor(f.a),
      b: Math.floor(f.b),
      attemptsCount: Math.max(0, Math.floor(f.attemptsCount)),
      recentMs: (f.recentMs as unknown[]).filter(isFiniteNum),
      recentOk: (f.recentOk as unknown[]).filter(isFiniteNum),
      medianMs: Math.round(f.medianMs),
      accuracy: f.accuracy,
      lastPracticedAt: Math.floor(f.lastPracticedAt),
    });
  }

  return {
    schemaVersion: 1,
    appVersion: o.appVersion,
    savedAt: Math.floor(o.savedAt),
    summary: {
      sparks: Math.max(0, Math.floor(summary.sparks)),
      collectiblesOwned: Math.max(0, Math.floor(summary.collectiblesOwned)),
      mPersistBps: Math.max(100, Math.floor(summary.mPersistBps)),
      totalAttempts: Math.max(0, Math.floor(summary.totalAttempts)),
      totalCorrect: Math.max(0, Math.floor(summary.totalCorrect)),
    },
    economy: {
      sparks: Math.max(0, Math.floor(economy.sparks)),
      dupePityCount: Math.max(0, Math.floor(economy.dupePityCount)),
      activeBoost,
    },
    flow: {
      surgePct: Math.max(0, Math.min(99, flow.surgePct)),
      goldenPrdN: Math.max(0, Math.floor(flow.goldenPrdN)),
      mRunIdx: Math.max(0, Math.floor(flow.mRunIdx)),
    },
    preferences: {
      theme: prefs.theme,
      soundEnabled: prefs.soundEnabled,
      hapticsEnabled: prefs.hapticsEnabled,
    },
    collectibles,
    skillStats,
    factMatrix,
  };
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64EncodeBytes(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += B64_CHARS[(triplet >> 18) & 0x3f];
    out += B64_CHARS[(triplet >> 12) & 0x3f];
    out += i + 1 < bytes.length ? B64_CHARS[(triplet >> 6) & 0x3f] : '=';
    out += i + 2 < bytes.length ? B64_CHARS[triplet & 0x3f] : '=';
  }
  return out;
}

function base64UrlDecodeToString(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const s = padded + '='.repeat(padLen);
  const bytes: number[] = [];
  for (let i = 0; i < s.length; i += 4) {
    const c0 = B64_CHARS.indexOf(s[i]);
    const c1 = B64_CHARS.indexOf(s[i + 1]);
    const c2 = s[i + 2] === '=' ? -1 : B64_CHARS.indexOf(s[i + 2]);
    const c3 = s[i + 3] === '=' ? -1 : B64_CHARS.indexOf(s[i + 3]);
    if (c0 < 0 || c1 < 0) throw new Error('Invalid base64url input');
    bytes.push((c0 << 2) | (c1 >> 4));
    if (c2 >= 0) bytes.push(((c1 & 0x0f) << 4) | (c2 >> 2));
    if (c3 >= 0) bytes.push(((c2 & 0x03) << 6) | c3);
  }
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder().decode(new Uint8Array(bytes));
  }
  return bytes.map((b) => String.fromCharCode(b)).join('');
}

/**
 * RFC 4648 base64url encoder without padding (pure JS — works identically in Hermes & Node).
 */
export function bytesToBase64Url(bytes: Uint8Array): string {
  return base64EncodeBytes(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Decodes the payload segment of a JWT (e.g. Google id_token) without external libraries.
 */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const json = base64UrlDecodeToString(parts[1]);
    const parsed = JSON.parse(json) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
