import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { bytesToBase64Url, decodeJwtPayload } from './snapshot';

WebBrowser.maybeCompleteAuthSession();

const DEFAULT_GOOGLE_ANDROID_CLIENT_ID =
  '171866074445-4gsu36b1elpnso8isk7v8gf5r72fqvb9.apps.googleusercontent.com';
const STORE_KEY = 'bdonk_google_auth_v1';
const OAUTH_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const OAUTH_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';
const SCOPES = ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/drive.appdata'].join(' ');

interface StoredAuthRecord {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: number;
  email: string;
  name: string | null;
  needsReconnect: boolean;
}

export interface GoogleSessionInfo {
  email: string;
  name: string | null;
  needsReconnect: boolean;
}

function getClientId(): string {
  const fromConfig = Constants.expoConfig?.extra?.googleAndroidClientId;
  return typeof fromConfig === 'string' && fromConfig.length > 0
    ? fromConfig
    : DEFAULT_GOOGLE_ANDROID_CLIENT_ID;
}

function getRedirectUri(clientId: string): string {
  const prefix = clientId.replace(/\.apps\.googleusercontent\.com$/, '');
  return `com.googleusercontent.apps.${prefix}:/oauth2redirect/google`;
}

async function readRecord(): Promise<StoredAuthRecord | null> {
  try {
    const raw = await SecureStore.getItemAsync(STORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuthRecord;
    if (!parsed || typeof parsed.email !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

async function writeRecord(record: StoredAuthRecord): Promise<void> {
  await SecureStore.setItemAsync(STORE_KEY, JSON.stringify(record));
}

function extractQueryParam(url: string, key: string): string | null {
  const qIdx = url.indexOf('?');
  if (qIdx < 0) return null;
  const hashIdx = url.indexOf('#', qIdx);
  const query = url.slice(qIdx + 1, hashIdx >= 0 ? hashIdx : undefined);
  for (const part of query.split('&')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const k = decodeURIComponent(part.slice(0, eq).replace(/\+/g, ' '));
    if (k === key) {
      return decodeURIComponent(part.slice(eq + 1).replace(/\+/g, ' '));
    }
  }
  return null;
}

function buildFormBody(params: Record<string, string>): string {
  return Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
}

function toSessionInfo(rec: StoredAuthRecord): GoogleSessionInfo {
  return {
    email: rec.email,
    name: rec.name,
    needsReconnect: rec.needsReconnect,
  };
}

export async function getStoredGoogleSession(): Promise<GoogleSessionInfo | null> {
  const rec = await readRecord();
  return rec ? toSessionInfo(rec) : null;
}

export async function signInWithGoogle(): Promise<GoogleSessionInfo> {
  const clientId = getClientId();
  const redirectUri = getRedirectUri(clientId);

  const verifierBytes = await Crypto.getRandomBytesAsync(32);
  const codeVerifier = bytesToBase64Url(verifierBytes);
  const digestB64 = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    codeVerifier,
    { encoding: Crypto.CryptoEncoding.BASE64 }
  );
  const codeChallenge = digestB64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const stateBytes = await Crypto.getRandomBytesAsync(16);
  const expectedState = bytesToBase64Url(stateBytes);

  const authParams = buildFormBody({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state: expectedState,
    access_type: 'offline',
    prompt: 'consent',
  });

  const result = await WebBrowser.openAuthSessionAsync(
    `${OAUTH_AUTH_URL}?${authParams}`,
    redirectUri
  );

  if (result.type !== 'success' || !result.url) {
    throw new Error('Sign-in cancelled');
  }

  const errParam = extractQueryParam(result.url, 'error');
  if (errParam) {
    throw new Error(`Google sign-in error: ${errParam}`);
  }

  const returnedState = extractQueryParam(result.url, 'state');
  if (!returnedState || returnedState !== expectedState) {
    throw new Error('OAuth state mismatch');
  }

  const code = extractQueryParam(result.url, 'code');
  if (!code) {
    throw new Error('Missing authorization code');
  }

  const tokenResp = await fetch(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: buildFormBody({
      client_id: clientId,
      code,
      code_verifier: codeVerifier,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
    }),
  });

  const tokenJson = (await tokenResp.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    id_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!tokenResp.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || tokenJson.error || 'Token exchange failed');
  }

  let email = '';
  let name: string | null = null;
  if (tokenJson.id_token) {
    const claims = decodeJwtPayload(tokenJson.id_token);
    if (claims) {
      if (typeof claims.email === 'string') email = claims.email;
      if (typeof claims.name === 'string') name = claims.name;
    }
  }

  if (!email) {
    try {
      const uiResp = await fetch(USERINFO_URL, {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      if (uiResp.ok) {
        const ui = (await uiResp.json()) as { email?: string; name?: string };
        if (typeof ui.email === 'string') email = ui.email;
        if (typeof ui.name === 'string') name = ui.name;
      }
    } catch {
      // non-fatal
    }
  }

  const expiresInSec = typeof tokenJson.expires_in === 'number' ? tokenJson.expires_in : 3500;
  const record: StoredAuthRecord = {
    accessToken: tokenJson.access_token,
    refreshToken: tokenJson.refresh_token ?? null,
    expiresAt: Date.now() + expiresInSec * 1000,
    email: email || 'Google Account',
    name,
    needsReconnect: false,
  };
  await writeRecord(record);
  return toSessionInfo(record);
}

export async function getValidAccessToken(): Promise<string | null> {
  const rec = await readRecord();
  if (!rec || rec.needsReconnect) return null;

  // Refresh proactively if within 60s of expiry
  if (Date.now() < rec.expiresAt - 60_000) {
    return rec.accessToken;
  }

  if (!rec.refreshToken) {
    await writeRecord({ ...rec, needsReconnect: true });
    return null;
  }

  try {
    const resp = await fetch(OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: buildFormBody({
        client_id: getClientId(),
        refresh_token: rec.refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    const json = (await resp.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
    };

    if (!resp.ok || !json.access_token) {
      if (json.error === 'invalid_grant') {
        await writeRecord({ ...rec, needsReconnect: true });
      }
      return null;
    }

    const expiresInSec = typeof json.expires_in === 'number' ? json.expires_in : 3500;
    const updated: StoredAuthRecord = {
      ...rec,
      accessToken: json.access_token,
      expiresAt: Date.now() + expiresInSec * 1000,
      needsReconnect: false,
    };
    await writeRecord(updated);
    return updated.accessToken;
  } catch {
    return null;
  }
}

export async function signOutGoogle(): Promise<void> {
  const rec = await readRecord();
  if (rec?.accessToken) {
    try {
      await fetch(`${OAUTH_REVOKE_URL}?token=${encodeURIComponent(rec.refreshToken ?? rec.accessToken)}`, {
        method: 'POST',
      });
    } catch {
      // best effort
    }
  }
  await SecureStore.deleteItemAsync(STORE_KEY);
}
