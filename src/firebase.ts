import {initializeApp} from 'firebase/app';
import {getAnalytics, isSupported as isAnalyticsSupported} from 'firebase/analytics';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {getDatabase, get, onValue, ref, set} from 'firebase/database';
import type {
  Challenge100State,
  ClinicSaveState,
  PlayerSkinConfig,
  UpgradeId,
} from './types/radiology';
import {decodeSkinCompact, encodeSkinCompact} from './data/playerSkins';

const firebaseConfig = {
  apiKey: 'AIzaSyAalmn8YA_1pYiUGCCD19SZjwQ5OOeXzpU',
  authDomain: 'xray-game.firebaseapp.com',
  databaseURL: 'https://xray-game-default-rtdb.firebaseio.com',
  projectId: 'xray-game',
  storageBucket: 'xray-game.firebasestorage.app',
  messagingSenderId: '188510345189',
  appId: '1:188510345189:web:72ae0e90edf8d55582c10c',
  measurementId: 'G-X09JXHF2CP',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const rtdb = getDatabase(app);

// Real server time offset from Firebase RTDB (.info/serverTimeOffset)
// Ensures 24-hour cooldown uses true server time and cannot be bypassed by changing device clock.
let serverTimeOffsetMs = 0;
let serverTimeSynced = false;
const serverTimeListeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  try {
    onValue(ref(rtdb, '.info/serverTimeOffset'), (snap) => {
      const val = snap.val();
      if (typeof val === 'number' && Number.isFinite(val)) {
        serverTimeOffsetMs = val;
        serverTimeSynced = true;
        serverTimeListeners.forEach((cb) => cb());
      }
    });
  } catch {
    // Fallback gracefully to local time if RTDB listener fails
  }
}

export function getServerNowMs(): number {
  return Date.now() + serverTimeOffsetMs;
}

export function isServerTimeSynced(): boolean {
  return serverTimeSynced;
}

export function subscribeServerTimeOffset(cb: () => void): () => void {
  serverTimeListeners.add(cb);
  return () => {
    serverTimeListeners.delete(cb);
  };
}

export function getAccountDailyClaimKey(uid: string): string {
  return `clinic_daily_last_claim_uid_${uid}`;
}

export function readAccountDailyClaim(uid?: string | null): number {
  if (typeof window === 'undefined' || !uid) return 0;
  let lsVal = 0;
  try {
    const raw = window.localStorage.getItem(getAccountDailyClaimKey(uid));
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) lsVal = parsed;
    }
  } catch {
    // Ignore restricted localStorage
  }

  let cookieVal = 0;
  try {
    const safeCookieName = `xr_dly_${uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`;
    const match = document.cookie.match(
      new RegExp(`(?:^|; )${safeCookieName}=([^;]+)`)
    );
    if (match && match[1]) {
      const parsed = Number(decodeURIComponent(match[1]));
      if (Number.isFinite(parsed) && parsed > 0) cookieVal = parsed;
    }
  } catch {
    // Ignore cookie errors
  }

  return Math.max(lsVal, cookieVal);
}

export function writeAccountDailyClaim(
  uid: string | null | undefined,
  timestamp: number
): void {
  if (typeof window === 'undefined' || !uid) return;
  if (!Number.isFinite(timestamp) || timestamp <= 0) return;
  const cleanTs = Math.round(timestamp);
  const existing = readAccountDailyClaim(uid);
  const bestTs = Math.max(existing, cleanTs);
  try {
    window.localStorage.setItem(getAccountDailyClaimKey(uid), String(bestTs));
  } catch {
    // Ignore storage quota issues
  }
  try {
    const safeCookieName = `xr_dly_${uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`;
    document.cookie = `${safeCookieName}=${encodeURIComponent(
      String(bestTs)
    )}; max-age=172800; path=/; SameSite=Lax`;
  } catch {
    // Ignore cookie errors
  }
}

void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Fallback safely if storage is restricted
});

if (typeof window !== 'undefined') {
  void isAnalyticsSupported()
    .then((supported) => {
      if (supported) {
        getAnalytics(app);
      }
    })
    .catch(() => {
      // Ignore analytics errors in sandboxed frames
    });
}

let activeAuthActionCount = 0;

export function isAuthFlowBusy(): boolean {
  return activeAuthActionCount > 0;
}

export function isAdminEmail(email?: string | null): boolean {
  if (typeof email !== 'string') return false;
  return email.trim().toLowerCase().endsWith('@admin.com');
}

export interface AuthResult {
  user: User;
  saveState: ClinicSaveState | null;
  cloudReachable: boolean;
  permissionDenied: boolean;
  isAdmin?: boolean;
}

export interface CloudSaveResult {
  synced: boolean;
  permissionDenied: boolean;
}

export interface CloudLoadResult {
  saveState: ClinicSaveState | null;
  synced: boolean;
  cloudReachable: boolean;
  permissionDenied: boolean;
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as {code: unknown}).code) : '';
  const msg = 'message' in err ? String((err as {message: unknown}).message) : '';
  return (
    code.toLowerCase().includes('permission-denied') ||
    code.toLowerCase().includes('permission_denied') ||
    msg.toLowerCase().includes('permission_denied') ||
    msg.toLowerCase().includes('permission denied')
  );
}

function sanitizeImagePathForRtdb(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  // Never exceed RTDB 50k char rule; drop giant base64 data URIs rather than failing save
  if (trimmed.length > 45000) return undefined;
  return trimmed;
}

const CH100_TOKEN_PREFIX = '__ch100:';
const GEL_TOKEN_PREFIX = '__gel:';
const CLAIM_TOKEN_PREFIX = '__dly:';
const GRANT_TOKEN_PREFIX = '__grant:';
const ROOM_TOKEN_PREFIX = '__room:';
const SKIN_TOKEN_PREFIX = '__skin:';

interface AccountCashGrant {
  grantId: string;
  email: string;
  targetCash: number;
}

const ACCOUNT_CASH_GRANTS: readonly AccountCashGrant[] = [
  {
    grantId: '831_1m',
    email: '831storeiq@gmail.com',
    targetCash: 1_000_000,
  },
];

const CHALLENGE_STATUS_RANK: Record<Challenge100State['status'], number> = {
  AVAILABLE: 0,
  ACTIVE: 1,
  EXPIRED: 2,
  COMPLETED: 3,
};

function sanitizeChallengeForCloud(
  raw?: Partial<Challenge100State> | null
): Challenge100State {
  if (!raw || typeof raw !== 'object') {
    return {status: 'AVAILABLE', patientsCompleted: 0, rewardClaimed: false};
  }
  const status: Challenge100State['status'] =
    raw.status === 'ACTIVE' ||
    raw.status === 'COMPLETED' ||
    raw.status === 'EXPIRED'
      ? raw.status
      : 'AVAILABLE';
  const startedAt =
    typeof raw.startedAt === 'number' && raw.startedAt > 0
      ? Math.round(raw.startedAt)
      : undefined;
  const expiresAt =
    typeof raw.expiresAt === 'number' && raw.expiresAt > 0
      ? Math.round(raw.expiresAt)
      : undefined;
  const completedAt =
    typeof raw.completedAt === 'number' && raw.completedAt > 0
      ? Math.round(raw.completedAt)
      : undefined;
  const patientsCompleted =
    typeof raw.patientsCompleted === 'number' && raw.patientsCompleted >= 0
      ? Math.min(100, Math.round(raw.patientsCompleted))
      : 0;
  return stripUndefined({
    status,
    ...(startedAt ? {startedAt} : {}),
    ...(expiresAt ? {expiresAt} : {}),
    patientsCompleted,
    rewardClaimed: Boolean(raw.rewardClaimed),
    ...(completedAt ? {completedAt} : {}),
  });
}

function encodeChallenge100Token(ch?: Challenge100State | null): string | null {
  if (!ch || ch.status === 'AVAILABLE') return null;
  const code =
    ch.status === 'COMPLETED' ? 'C' : ch.status === 'EXPIRED' ? 'E' : 'A';
  const startSec = ch.startedAt
    ? Math.floor(ch.startedAt / 1000).toString(36)
    : '0';
  const expSec = ch.expiresAt
    ? Math.floor(ch.expiresAt / 1000).toString(36)
    : '0';
  const count = Math.max(
    0,
    Math.min(100, Math.round(ch.patientsCompleted || 0))
  );
  const claimed = ch.rewardClaimed ? '1' : '0';
  const compSec = ch.completedAt
    ? Math.floor(ch.completedAt / 1000).toString(36)
    : '0';
  const token = `${CH100_TOKEN_PREFIX}${code}:${startSec}:${expSec}:${count}:${claimed}:${compSec}`;
  return token.length <= 40 ? token : null;
}

function decodeChallenge100Token(token: string): Challenge100State | null {
  if (!token.startsWith(CH100_TOKEN_PREFIX)) return null;
  const parts = token.slice(CH100_TOKEN_PREFIX.length).split(':');
  if (parts.length < 5) return null;
  const [code, start36, exp36, countStr, claimedStr, comp36] = parts;
  const status: Challenge100State['status'] =
    code === 'C'
      ? 'COMPLETED'
      : code === 'E'
        ? 'EXPIRED'
        : code === 'A'
          ? 'ACTIVE'
          : 'AVAILABLE';
  const startSec = parseInt(start36, 36);
  const expSec = parseInt(exp36, 36);
  const compSec = comp36 ? parseInt(comp36, 36) : 0;
  const count = parseInt(countStr, 10);
  return sanitizeChallengeForCloud({
    status,
    startedAt: Number.isFinite(startSec) && startSec > 0 ? startSec * 1000 : undefined,
    expiresAt: Number.isFinite(expSec) && expSec > 0 ? expSec * 1000 : undefined,
    patientsCompleted: Number.isFinite(count) ? count : 0,
    rewardClaimed: claimedStr === '1',
    completedAt: Number.isFinite(compSec) && compSec > 0 ? compSec * 1000 : undefined,
  });
}

function encodeGelToken(gelUses?: number): string | null {
  if (typeof gelUses !== 'number' || !Number.isFinite(gelUses)) return null;
  const clamped = Math.max(0, Math.min(9999, Math.round(gelUses)));
  return `${GEL_TOKEN_PREFIX}${clamped}`;
}

function decodeGelToken(token: string): number | null {
  if (!token.startsWith(GEL_TOKEN_PREFIX)) return null;
  const parsed = parseInt(token.slice(GEL_TOKEN_PREFIX.length), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function encodeClaimToken(timestamp?: number): string | null {
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp) || timestamp <= 0) return null;
  const sec = Math.ceil(timestamp / 1000).toString(36);
  return `${CLAIM_TOKEN_PREFIX}${sec}`;
}

function decodeClaimToken(token: string): number | null {
  if (!token.startsWith(CLAIM_TOKEN_PREFIX)) return null;
  const sec = parseInt(token.slice(CLAIM_TOKEN_PREFIX.length), 36);
  return Number.isFinite(sec) && sec > 0 ? sec * 1000 : null;
}

function encodeGrantToken(grantId: string): string | null {
  const clean = grantId.trim();
  if (!clean) return null;
  const token = `${GRANT_TOKEN_PREFIX}${clean}`;
  return token.length <= 40 ? token : null;
}

function decodeGrantToken(token: string): string | null {
  if (!token.startsWith(GRANT_TOKEN_PREFIX)) return null;
  const clean = token.slice(GRANT_TOKEN_PREFIX.length).trim();
  return clean ? clean : null;
}

export function mergeAppliedGrants(
  a?: string[] | null,
  b?: string[] | null
): string[] {
  const out = new Set<string>();
  if (Array.isArray(a)) {
    for (const item of a) {
      if (typeof item === 'string' && item.trim()) out.add(item.trim());
    }
  }
  if (Array.isArray(b)) {
    for (const item of b) {
      if (typeof item === 'string' && item.trim()) out.add(item.trim());
    }
  }
  return Array.from(out);
}

export function applyAccountCashGrants(
  email: string | null | undefined,
  save: ClinicSaveState
): {save: ClinicSaveState; changed: boolean} {
  const normalizedEmail = (email || '').trim().toLowerCase();
  if (!normalizedEmail) return {save, changed: false};

  const matchingGrants = ACCOUNT_CASH_GRANTS.filter(
    (g) => g.email.toLowerCase() === normalizedEmail
  );
  if (matchingGrants.length === 0) return {save, changed: false};

  const existingGrants = mergeAppliedGrants(save.appliedGrants);
  let cash = Number(save.cash) || 0;
  let changed = false;

  for (const grant of matchingGrants) {
    if (!existingGrants.includes(grant.grantId)) {
      cash = grant.targetCash;
      existingGrants.push(grant.grantId);
      changed = true;
    }
  }

  if (!changed) return {save, changed: false};

  return {
    save: stripUndefined({
      ...save,
      cash,
      appliedGrants: existingGrants,
      updatedAt: Math.max((save.updatedAt || 0) + 1, Date.now()),
    }),
    changed: true,
  };
}

export function mergeChallenge100(
  a?: Challenge100State | null,
  b?: Challenge100State | null
): Challenge100State | undefined {
  if (!a && !b) return undefined;
  const cleanA = a ? sanitizeChallengeForCloud(a) : null;
  const cleanB = b ? sanitizeChallengeForCloud(b) : null;
  if (!cleanA) return cleanB ?? undefined;
  if (!cleanB) return cleanA;

  const rankA = CHALLENGE_STATUS_RANK[cleanA.status] ?? 0;
  const rankB = CHALLENGE_STATUS_RANK[cleanB.status] ?? 0;
  if (rankA > rankB) return cleanA;
  if (rankB > rankA) return cleanB;

  if (cleanA.status === 'ACTIVE') {
    const startedAt =
      cleanA.startedAt && cleanB.startedAt
        ? Math.min(cleanA.startedAt, cleanB.startedAt)
        : cleanA.startedAt || cleanB.startedAt;
    const expiresAt =
      cleanA.expiresAt && cleanB.expiresAt
        ? Math.min(cleanA.expiresAt, cleanB.expiresAt)
        : cleanA.expiresAt || cleanB.expiresAt;
    return sanitizeChallengeForCloud({
      status: 'ACTIVE',
      startedAt,
      expiresAt,
      patientsCompleted: Math.max(
        cleanA.patientsCompleted || 0,
        cleanB.patientsCompleted || 0
      ),
      rewardClaimed: Boolean(cleanA.rewardClaimed || cleanB.rewardClaimed),
    });
  }

  return sanitizeChallengeForCloud({
    ...cleanA,
    patientsCompleted: Math.max(
      cleanA.patientsCompleted || 0,
      cleanB.patientsCompleted || 0
    ),
    rewardClaimed: Boolean(cleanA.rewardClaimed || cleanB.rewardClaimed),
    completedAt: cleanA.completedAt || cleanB.completedAt,
  });
}

function stripMetaTokens(upgrades: unknown): UpgradeId[] {
  if (!Array.isArray(upgrades)) return [];
  return upgrades.filter(
    (u): u is UpgradeId =>
      typeof u === 'string' &&
      !u.startsWith(CH100_TOKEN_PREFIX) &&
      !u.startsWith(GEL_TOKEN_PREFIX) &&
      !u.startsWith(CLAIM_TOKEN_PREFIX) &&
      !u.startsWith(GRANT_TOKEN_PREFIX) &&
      !u.startsWith(ROOM_TOKEN_PREFIX) &&
      !u.startsWith(SKIN_TOKEN_PREFIX)
  );
}

function attachPermanentAccountTokens(save: ClinicSaveState): string[] {
  const grants = mergeAppliedGrants(save.appliedGrants);
  const out: string[] = [];
  for (const id of grants) {
    const token = encodeGrantToken(id);
    if (token && !out.includes(token)) out.push(token);
  }
  if (typeof save.ownedRoomCode === 'string' && save.ownedRoomCode.trim()) {
    const roomToken = `${ROOM_TOKEN_PREFIX}${save.ownedRoomCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 10)}`;
    if (roomToken.length <= 40) out.push(roomToken);
  }
  if (save.playerSkin) {
    const skinToken = `${SKIN_TOKEN_PREFIX}${encodeSkinCompact(save.playerSkin)}`;
    if (skinToken.length <= 40) out.push(skinToken);
  }
  return out;
}

function attachMetaTokens(save: ClinicSaveState): string[] {
  const clean = stripMetaTokens(save.ownedUpgrades);
  const out: string[] = [...clean];
  const chToken = encodeChallenge100Token(save.challenge100);
  if (chToken) out.push(chToken);
  const gelToken = encodeGelToken(save.gelUses);
  if (gelToken) out.push(gelToken);
  const claimToken = encodeClaimToken(save.dailyLastClaimTimestamp);
  if (claimToken) out.push(claimToken);
  for (const permToken of attachPermanentAccountTokens(save)) {
    if (!out.includes(permToken)) out.push(permToken);
  }
  return out;
}

export function hydrateSaveFromRtdb(
  raw: ClinicSaveState | null | undefined
): ClinicSaveState | null {
  if (!raw || typeof raw !== 'object') return null;
  const rawUpgrades = Array.isArray(raw.ownedUpgrades)
    ? (raw.ownedUpgrades as unknown[])
    : [];

  let decodedChallenge: Challenge100State | null = null;
  let decodedGel: number | null = null;
  let decodedClaim: number | null = null;
  let decodedRoomCode: string | null = null;
  let decodedSkin: PlayerSkinConfig | null = null;
  const decodedGrants: string[] = [];
  const cleanUpgrades: UpgradeId[] = [];

  for (const item of rawUpgrades) {
    if (typeof item !== 'string') continue;
    if (item.startsWith(CH100_TOKEN_PREFIX)) {
      const parsed = decodeChallenge100Token(item);
      if (parsed) {
        decodedChallenge = mergeChallenge100(decodedChallenge, parsed) ?? parsed;
      }
      continue;
    }
    if (item.startsWith(GEL_TOKEN_PREFIX)) {
      const parsed = decodeGelToken(item);
      if (parsed !== null) decodedGel = parsed;
      continue;
    }
    if (item.startsWith(CLAIM_TOKEN_PREFIX)) {
      const parsed = decodeClaimToken(item);
      if (parsed !== null) decodedClaim = Math.max(decodedClaim ?? 0, parsed);
      continue;
    }
    if (item.startsWith(GRANT_TOKEN_PREFIX)) {
      const parsed = decodeGrantToken(item);
      if (parsed) decodedGrants.push(parsed);
      continue;
    }
    if (item.startsWith(ROOM_TOKEN_PREFIX)) {
      const parsed = item.slice(ROOM_TOKEN_PREFIX.length).trim().toUpperCase();
      if (parsed) decodedRoomCode = parsed;
      continue;
    }
    if (item.startsWith(SKIN_TOKEN_PREFIX)) {
      const parsed = decodeSkinCompact(item.slice(SKIN_TOKEN_PREFIX.length));
      if (parsed) decodedSkin = parsed;
      continue;
    }
    cleanUpgrades.push(item as UpgradeId);
  }

  const mergedChallenge = mergeChallenge100(raw.challenge100, decodedChallenge);
  const resolvedGel =
    typeof raw.gelUses === 'number' && Number.isFinite(raw.gelUses)
      ? raw.gelUses
      : decodedGel !== null
        ? decodedGel
        : undefined;

  const resolvedClaim = Math.max(
    typeof raw.dailyLastClaimTimestamp === 'number' && Number.isFinite(raw.dailyLastClaimTimestamp)
      ? raw.dailyLastClaimTimestamp
      : 0,
    decodedClaim ?? 0
  );

  const resolvedGrants = mergeAppliedGrants(raw.appliedGrants, decodedGrants);
  const resolvedRoomCode =
    typeof raw.ownedRoomCode === 'string' && raw.ownedRoomCode.trim()
      ? raw.ownedRoomCode.trim().toUpperCase()
      : decodedRoomCode ?? undefined;
  const resolvedSkin = raw.playerSkin ?? decodedSkin ?? undefined;

  return stripUndefined({
    ...raw,
    ownedUpgrades: cleanUpgrades,
    ...(mergedChallenge ? {challenge100: mergedChallenge} : {}),
    ...(typeof resolvedGel === 'number' ? {gelUses: resolvedGel} : {}),
    ...(resolvedClaim > 0 ? {dailyLastClaimTimestamp: resolvedClaim} : {}),
    ...(resolvedGrants.length > 0 ? {appliedGrants: resolvedGrants} : {}),
    ...(resolvedRoomCode ? {ownedRoomCode: resolvedRoomCode} : {}),
    ...(resolvedSkin ? {playerSkin: resolvedSkin} : {}),
  });
}

function buildRtdbCases(
  cases: ClinicSaveState['completedCases'] | undefined,
  includeExtended: boolean,
  legacyModalityCompat = false
) {
  return (Array.isArray(cases) ? cases : []).slice(0, 60).map((c) => {
    const avatar = sanitizeImagePathForRtdb(c.patientAvatarPath);
    const examImg = sanitizeImagePathForRtdb(c.examImagePath);
    const safeModality =
      legacyModalityCompat && c.modality === 'ULTRASOUND'
        ? 'XRAY'
        : c.modality || 'XRAY';
    return stripUndefined({
      id: String(c.id || `case-${Date.now()}`),
      patientNameAr: String(c.patientNameAr || '').slice(0, 118),
      ...(avatar ? {patientAvatarPath: avatar} : {}),
      ...(includeExtended && typeof c.patientAge === 'number'
        ? {patientAge: Math.max(0, Math.min(130, Math.round(c.patientAge)))}
        : {}),
      examTitleAr: String(c.examTitleAr || '').slice(0, 198),
      ...(examImg ? {examImagePath: examImg} : {}),
      modality: safeModality,
      ...(includeExtended && c.sideUsed ? {sideUsed: c.sideUsed} : {}),
      ...(includeExtended && typeof c.hasFracture === 'boolean'
        ? {hasFracture: c.hasFracture}
        : {}),
      findingAr: String(c.findingAr || '').slice(0, 580),
      earned: Math.max(0, Number(c.earned) || 0),
      kvpUsed: Math.max(0, Math.min(300, Number(c.kvpUsed) || 0)),
      masUsed: Math.max(0, Math.min(1000, Number(c.masUsed) || 0)),
      shieldUsed: Boolean(c.shieldUsed),
      ...(c.postureUsed
        ? {postureUsed: String(c.postureUsed).slice(0, 32)}
        : {}),
      timestamp: Number(c.timestamp) || Date.now(),
    });
  });
}

function buildSanitizedSavePayload(
  save: ClinicSaveState,
  includeExtendedCaseFields: boolean,
  includeModernTopLevelFields = true
): ClinicSaveState {
  const cleanChallenge = sanitizeChallengeForCloud(save.challenge100);
  const cleanDayHistory = Array.isArray(save.dayHistory)
    ? save.dayHistory.slice(0, 30).map((d) => {
        const {xrEarned: _omitXr, ...cleanDay} = d;
        return cleanDay;
      })
    : [];

  return stripUndefined({
    cash: Math.max(0, Number(save.cash) || 0),
    totalRevenue: Math.max(0, Number(save.totalRevenue) || 0),
    films: Math.max(0, Number(save.films) || 0),
    ...(includeModernTopLevelFields && typeof save.gelUses === 'number'
      ? {gelUses: Math.max(0, Math.min(10000, Math.round(save.gelUses)))}
      : {}),
    cartonsBought: Math.max(0, Number(save.cartonsBought) || 0),
    patientsServed: Math.max(0, Number(save.patientsServed) || 0),
    retakesCount: Math.max(0, Number(save.retakesCount) || 0),
    filmDebt: Math.max(0, Number(save.filmDebt) || 0),
    ownedUpgrades: (includeModernTopLevelFields
      ? [
          ...stripMetaTokens(save.ownedUpgrades),
          ...attachPermanentAccountTokens(save),
        ]
      : attachMetaTokens(save)) as ClinicSaveState['ownedUpgrades'],
    completedCases: buildRtdbCases(
      save.completedCases,
      includeExtendedCaseFields,
      !includeModernTopLevelFields
    ) as ClinicSaveState['completedCases'],
    soundEnabled: Boolean(save.soundEnabled),
    updatedAt: Number(save.updatedAt) || Date.now(),
    currentDay: Math.max(1, Number(save.currentDay) || 1),
    dailyTargetPatients: Math.max(
      1,
      Math.min(500, Number(save.dailyTargetPatients) || 12)
    ),
    dailyPatientsHandled: Math.max(0, Number(save.dailyPatientsHandled) || 0),
    dailyEarned: Math.max(0, Number(save.dailyEarned) || 0),
    dailySpentPurchases: Math.max(0, Number(save.dailySpentPurchases) || 0),
    dailySpentExpenses: Math.max(0, Number(save.dailySpentExpenses) || 0),
    dailyRetakes: Math.max(0, Number(save.dailyRetakes) || 0),
    dailyFilmsUsed: Math.max(0, Number(save.dailyFilmsUsed) || 0),
    dayCompletedAwaitingNext: Boolean(save.dayCompletedAwaitingNext),
    dayHistory: cleanDayHistory,
    ...(includeModernTopLevelFields ? {challenge100: cleanChallenge} : {}),
    ...(includeModernTopLevelFields &&
    typeof save.dailyLastClaimTimestamp === 'number' &&
    save.dailyLastClaimTimestamp > 0
      ? {dailyLastClaimTimestamp: Math.round(save.dailyLastClaimTimestamp)}
      : {}),
  });
}

/**
 * Legacy-compatible subset matching older database.rules.json schemas
 * (before daily shift / challenge100 fields were added), embedding compact
 * challenge100 & gelUses tokens inside ownedUpgrades (<= 40 chars each) so
 * one-time challenge progress still persists across devices immediately.
 */
function toLegacyRtdbSavePayload(save: ClinicSaveState): ClinicSaveState {
  return stripUndefined({
    cash: Math.max(0, Number(save.cash) || 0),
    totalRevenue: Math.max(0, Number(save.totalRevenue) || 0),
    films: Math.max(0, Number(save.films) || 0),
    cartonsBought: Math.max(0, Number(save.cartonsBought) || 0),
    patientsServed: Math.max(0, Number(save.patientsServed) || 0),
    retakesCount: Math.max(0, Number(save.retakesCount) || 0),
    filmDebt: Math.max(0, Number(save.filmDebt) || 0),
    ownedUpgrades: attachMetaTokens(save) as ClinicSaveState['ownedUpgrades'],
    completedCases: buildRtdbCases(
      save.completedCases,
      false,
      true
    ) as ClinicSaveState['completedCases'],
    soundEnabled: Boolean(save.soundEnabled),
    updatedAt: Number(save.updatedAt) || Date.now(),
  });
}

export function mapFirebaseAuthError(
  error: unknown,
  lang: 'ar' | 'en' = 'ar'
): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as {code: string}).code)
      : '';
  const isEn = lang === 'en';

  switch (code) {
    case 'auth/email-already-in-use':
      return isEn
        ? 'This email is already registered. Try signing in instead.'
        : 'هذا البريد الإلكتروني مسجل مسبقاً. جرّب تسجيل الدخول بدلاً من إنشاء حساب جديد.';
    case 'auth/invalid-email':
      return isEn
        ? 'Invalid email address format.'
        : 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/weak-password':
      return isEn
        ? 'Password is too weak; it must be at least 6 characters.'
        : 'كلمة المرور ضعيفة جداً؛ يجب أن تتكون من 6 أحرف على الأقل.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return isEn
        ? 'Incorrect email or password.'
        : 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/too-many-requests':
      return isEn
        ? 'Too many attempts temporarily. Please wait a moment and try again.'
        : 'تم تجاوز عدد المحاولات المسموح بها مؤقتاً. انتظر قليلاً ثم أعد المحاولة.';
    case 'auth/network-request-failed':
      return isEn
        ? 'Network connection failed. Please check your internet and retry.'
        : 'تعذر الاتصال بالشبكة. تحقق من اتصالك بالإنترنت وحاول مجدداً.';
    case 'auth/operation-not-allowed':
      return isEn
        ? 'Please enable Email/Password authentication in Firebase settings.'
        : 'يرجى تفعيل تسجيل الدخول بالبريد الإلكتروني وكلمة المرور في إعدادات Firebase Authentication.';
    case 'auth/registration-restricted':
      return isEn
        ? 'This email address cannot be used for registration. Please use another personal email address.'
        : 'لا يمكن استخدام هذا البريد الإلكتروني للتسجيل. يرجى استخدام بريد إلكتروني شخصي آخر.';
    default:
      return isEn
        ? 'Authentication error. Check your details and try again.'
        : 'حدث خطأ أثناء المصادقة. تأكد من البيانات وحاول مرة أخرى.';
  }
}

export function getLocalBackupKey(uid: string): string {
  return `radiology_clinic_save_uid_${uid}`;
}

export function getProgressScore(
  s: Partial<ClinicSaveState> | null | undefined
): number {
  if (!s) return -1;
  const ch = s.challenge100;
  const challengeScore =
    ch?.status === 'COMPLETED'
      ? 800000
      : ch?.status === 'EXPIRED'
        ? 600000
        : ch?.status === 'ACTIVE'
          ? 50000 + (ch.patientsCompleted || 0) * 5000
          : 0;
  const realUpgradeCount = stripMetaTokens(s.ownedUpgrades).length;
  const grantCount = Array.isArray(s.appliedGrants) ? s.appliedGrants.length : 0;
  const roomBonus = s.ownedRoomCode ? 500000 : 0;
  return (
    (s.patientsServed || 0) * 1000000 +
    ((s.currentDay || 1) - 1) * 500000 +
    (s.dailyPatientsHandled || 0) * 100000 +
    (s.totalRevenue || 0) * 1000 +
    realUpgradeCount * 250000 +
    grantCount * 1500000 +
    roomBonus +
    (s.dayHistory?.length || 0) * 100000 +
    challengeScore +
    (s.cartonsBought || 0) * 10000 +
    (s.retakesCount || 0) * 1000 +
    (s.dailyFilmsUsed || 0) * 500 +
    (s.films || 0) * 10 +
    (s.cash || 0)
  );
}

export function saveClinicProgressLocal(
  uid: string,
  saveState: ClinicSaveState
): ClinicSaveState {
  const bestClaim = Math.max(
    saveState.dailyLastClaimTimestamp || 0,
    readAccountDailyClaim(uid)
  );
  if (bestClaim > 0) {
    writeAccountDailyClaim(uid, bestClaim);
  }
  const stamped: ClinicSaveState = stripUndefined({
    ...saveState,
    ...(bestClaim > 0 ? {dailyLastClaimTimestamp: bestClaim} : {}),
    updatedAt: saveState.updatedAt || Date.now(),
  });
  try {
    localStorage.setItem(getLocalBackupKey(uid), JSON.stringify(stamped));
  } catch {
    // Ignore storage quota issues
  }
  return stamped;
}

async function writeRtdbSave(
  uid: string,
  stamped: ClinicSaveState
): Promise<{ok: boolean; permissionDenied: boolean}> {
  const tier1Payload = buildSanitizedSavePayload(stamped, true, true);
  try {
    await set(ref(rtdb, `clinics/${uid}/save`), tier1Payload);
    return {ok: true, permissionDenied: false};
  } catch (err) {
    if (!isPermissionDeniedError(err)) {
      return {ok: false, permissionDenied: false};
    }

    // Tier 2: Keep ALL daily fields while encoding challenge100 & gelUses inside ownedUpgrades
    // (compatible with already-deployed strict RTDB database.rules.json).
    try {
      await set(
        ref(rtdb, `clinics/${uid}/save`),
        buildSanitizedSavePayload(stamped, true, false)
      );
      return {ok: true, permissionDenied: false};
    } catch (tier2Err) {
      if (!isPermissionDeniedError(tier2Err)) {
        return {ok: false, permissionDenied: false};
      }

      // Tier 2b: Same as Tier 2 without newer extended CompletedCase fields
      try {
        await set(
          ref(rtdb, `clinics/${uid}/save`),
          buildSanitizedSavePayload(stamped, false, false)
        );
        return {ok: true, permissionDenied: false};
      } catch (tier2bErr) {
        if (!isPermissionDeniedError(tier2bErr)) {
          return {ok: false, permissionDenied: false};
        }

        // Tier 3: Minimal legacy payload (still preserves challenge100 & gelUses tokens)
        try {
          await set(
            ref(rtdb, `clinics/${uid}/save`),
            toLegacyRtdbSavePayload(stamped)
          );
          return {ok: true, permissionDenied: false};
        } catch (fallbackErr) {
          return {
            ok: false,
            permissionDenied: isPermissionDeniedError(fallbackErr),
          };
        }
      }
    }
  }
}

export async function saveClinicProgressToCloud(
  uid: string,
  saveState: ClinicSaveState
): Promise<CloudSaveResult> {
  const bestClaim = Math.max(
    saveState.dailyLastClaimTimestamp || 0,
    readAccountDailyClaim(uid)
  );
  const stamped: ClinicSaveState = stripUndefined({
    ...saveState,
    ...(bestClaim > 0 ? {dailyLastClaimTimestamp: bestClaim} : {}),
    updatedAt: saveState.updatedAt || Date.now(),
  });
  saveClinicProgressLocal(uid, stamped);

  const rtdbRes = await writeRtdbSave(uid, stamped);
  return {
    synced: rtdbRes.ok,
    permissionDenied: !rtdbRes.ok && rtdbRes.permissionDenied,
  };
}

export async function loadClinicProgressFromCloud(
  uid: string
): Promise<CloudLoadResult> {
  let localData: ClinicSaveState | null = null;
  try {
    const cached = localStorage.getItem(getLocalBackupKey(uid));
    if (cached) {
      localData = JSON.parse(cached) as ClinicSaveState;
    }
  } catch {
    localData = null;
  }

  let cloudReachable = false;
  let permissionDenied = false;

  try {
    const snap = await get(ref(rtdb, `clinics/${uid}/save`));
    cloudReachable = true;
    if (snap.exists()) {
      const cloudData =
        hydrateSaveFromRtdb(snap.val() as ClinicSaveState) ??
        (snap.val() as ClinicSaveState);
      const cleanLocal = localData
        ? hydrateSaveFromRtdb(localData) ?? localData
        : null;
      const mergedChallenge = mergeChallenge100(
        cloudData.challenge100,
        cleanLocal?.challenge100
      );
      const mergedGrants = mergeAppliedGrants(
        cloudData.appliedGrants,
        cleanLocal?.appliedGrants
      );
      const cloudTime = cloudData.updatedAt || 0;
      const localTime = cleanLocal?.updatedAt || 0;
      const cloudScore = getProgressScore(cloudData);
      const localScore = getProgressScore(cleanLocal);

      const resolvedDailyClaim = Math.max(
        cleanLocal?.dailyLastClaimTimestamp || 0,
        cloudData?.dailyLastClaimTimestamp || 0,
        readAccountDailyClaim(uid)
      );
      if (resolvedDailyClaim > 0) {
        writeAccountDailyClaim(uid, resolvedDailyClaim);
      }

      // Keep whichever snapshot holds greater cumulative clinic progress (monotonic score),
      // while ALWAYS preserving the most advanced one-time challenge100 state, applied grants, and daily reward claim timestamp across devices.
      if (
        cleanLocal &&
        localScore > 0 &&
        (cloudScore <= 0 ||
          localScore > cloudScore ||
          (localScore === cloudScore && localTime > cloudTime))
      ) {
        const mergedLocal: ClinicSaveState = stripUndefined({
          ...cleanLocal,
          ...(mergedChallenge ? {challenge100: mergedChallenge} : {}),
          ...(resolvedDailyClaim > 0 ? {dailyLastClaimTimestamp: resolvedDailyClaim} : {}),
          ...(mergedGrants.length > 0 ? {appliedGrants: mergedGrants} : {}),
        });
        void writeRtdbSave(uid, mergedLocal);
        saveClinicProgressLocal(uid, mergedLocal);
        return {
          saveState: mergedLocal,
          synced: true,
          cloudReachable: true,
          permissionDenied: false,
        };
      }

      const mergedCloud: ClinicSaveState = stripUndefined({
        ...cloudData,
        ...(mergedChallenge ? {challenge100: mergedChallenge} : {}),
        ...(resolvedDailyClaim > 0 ? {dailyLastClaimTimestamp: resolvedDailyClaim} : {}),
        ...(mergedGrants.length > 0 ? {appliedGrants: mergedGrants} : {}),
      });
      // If local device had a started/more advanced challenge than cloud, new applied grants, or more recent daily claim, immediately sync it up
      const cloudChRank =
        CHALLENGE_STATUS_RANK[cloudData.challenge100?.status ?? 'AVAILABLE'] ??
        0;
      const mergedChRank =
        CHALLENGE_STATUS_RANK[mergedChallenge?.status ?? 'AVAILABLE'] ?? 0;
      const cloudGrantCount = Array.isArray(cloudData.appliedGrants)
        ? cloudData.appliedGrants.length
        : 0;
      if (
        resolvedDailyClaim > (cloudData.dailyLastClaimTimestamp || 0) ||
        mergedChRank > cloudChRank ||
        mergedGrants.length > cloudGrantCount ||
        (mergedChallenge?.patientsCompleted || 0) >
          (cloudData.challenge100?.patientsCompleted || 0)
      ) {
        void writeRtdbSave(uid, {
          ...mergedCloud,
          updatedAt: Math.max(mergedCloud.updatedAt || 0, Date.now()),
        });
      }
      saveClinicProgressLocal(uid, mergedCloud);
      return {
        saveState: mergedCloud,
        synced: true,
        cloudReachable: true,
        permissionDenied: false,
      };
    }
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      permissionDenied = true;
    }
  }

  if (localData) {
    const cleanLocal = hydrateSaveFromRtdb(localData) ?? localData;
    const resolvedDailyClaim = Math.max(
      cleanLocal.dailyLastClaimTimestamp || 0,
      readAccountDailyClaim(uid)
    );
    if (resolvedDailyClaim > 0) {
      writeAccountDailyClaim(uid, resolvedDailyClaim);
    }
    const patchedLocal = stripUndefined({
      ...cleanLocal,
      ...(resolvedDailyClaim > 0 ? {dailyLastClaimTimestamp: resolvedDailyClaim} : {}),
    });
    if (cloudReachable && getProgressScore(patchedLocal) > 0) {
      void writeRtdbSave(uid, patchedLocal);
    }
    return {
      saveState: patchedLocal,
      synced: cloudReachable,
      cloudReachable,
      permissionDenied,
    };
  }

  const fallbackClaim = readAccountDailyClaim(uid);
  if (fallbackClaim > 0) {
    return {
      saveState: null,
      synced: cloudReachable,
      cloudReachable,
      permissionDenied,
    };
  }

  return {
    saveState: null,
    synced: cloudReachable,
    cloudReachable,
    permissionDenied,
  };
}

export function subscribeToClinicProgress(
  uid: string,
  onCloudUpdate: (cloudSave: ClinicSaveState) => void
): () => void {
  const saveRef = ref(rtdb, `clinics/${uid}/save`);
  return onValue(
    saveRef,
    (snapshot) => {
      if (!snapshot.exists()) return;
      const cloudData = hydrateSaveFromRtdb(snapshot.val() as ClinicSaveState);
      if (cloudData && typeof cloudData === 'object') {
        onCloudUpdate(cloudData);
      }
    },
    () => {
      // Ignore transient listener errors
    }
  );
}

export async function registerTechAccount(params: {
  name: string;
  email: string;
  password: string;
  initialSave: ClinicSaveState;
}): Promise<AuthResult> {
  const cleanName = params.name.trim();
  const cleanEmail = params.email.trim();
  if (isAdminEmail(cleanEmail)) {
    throw Object.assign(new Error('Registration not allowed for this email.'), {
      code: 'auth/registration-restricted',
    });
  }
  activeAuthActionCount += 1;

  try {
    const cred = await createUserWithEmailAndPassword(
      auth,
      cleanEmail,
      params.password
    );

    if (cleanName) {
      await updateProfile(cred.user, {displayName: cleanName});
    }

    const now = getServerNowMs();
    const {save: stampedInit} = applyAccountCashGrants(
      cleanEmail,
      stripUndefined({
        ...params.initialSave,
        dailyLastClaimTimestamp: params.initialSave.dailyLastClaimTimestamp || 0,
        updatedAt: now,
      })
    );

    saveClinicProgressLocal(cred.user.uid, stampedInit);

    const profilePayload = {
      name: cleanName || cleanEmail.split('@')[0] || 'Radiographer',
      email: cleanEmail,
      createdAt: now,
    };

    let cloudReachable = false;
    let permissionDenied = false;

    try {
      await set(ref(rtdb, `clinics/${cred.user.uid}`), {
        profile: profilePayload,
        save: buildSanitizedSavePayload(stampedInit, true, true),
      });
      cloudReachable = true;
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        try {
          await set(ref(rtdb, `clinics/${cred.user.uid}`), {
            profile: profilePayload,
            save: buildSanitizedSavePayload(stampedInit, true, false),
          });
          cloudReachable = true;
        } catch (tier2Err) {
          if (isPermissionDeniedError(tier2Err)) {
            try {
              await set(ref(rtdb, `clinics/${cred.user.uid}`), {
                profile: profilePayload,
                save: toLegacyRtdbSavePayload(stampedInit),
              });
              cloudReachable = true;
            } catch (fallbackErr) {
              permissionDenied = isPermissionDeniedError(fallbackErr);
            }
          }
        }
      }
    }

    return {
      user: cred.user,
      saveState: stampedInit,
      cloudReachable,
      permissionDenied,
    };
  } finally {
    activeAuthActionCount = Math.max(0, activeAuthActionCount - 1);
  }
}

export async function loginTechAccount(params: {
  email: string;
  password: string;
}): Promise<AuthResult> {
  activeAuthActionCount += 1;

  try {
    const cred = await signInWithEmailAndPassword(
      auth,
      params.email.trim(),
      params.password
    );

    if (isAdminEmail(cred.user.email)) {
      return {
        user: cred.user,
        saveState: null,
        cloudReachable: true,
        permissionDenied: false,
        isAdmin: true,
      };
    }

    const loaded = await loadClinicProgressFromCloud(cred.user.uid);
    return {
      user: cred.user,
      saveState: loaded.saveState,
      cloudReachable: loaded.cloudReachable,
      permissionDenied: loaded.permissionDenied,
    };
  } finally {
    activeAuthActionCount = Math.max(0, activeAuthActionCount - 1);
  }
}

export interface AdminClinicUserRecord {
  uid: string;
  name: string;
  email: string;
  createdAt: number;
  save: ClinicSaveState | null;
  progressScore: number;
}

export interface AdminFetchUsersResult {
  users: AdminClinicUserRecord[];
  permissionDenied: boolean;
  errorMessage?: string;
}

export async function fetchAllClinicUsersForAdmin(): Promise<AdminFetchUsersResult> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isAdminEmail(currentUser.email)) {
    return {users: [], permissionDenied: true};
  }

  try {
    const snap = await get(ref(rtdb, 'clinics'));
    if (!snap.exists()) {
      return {users: [], permissionDenied: false};
    }

    const rawClinics = snap.val() as Record<
      string,
      {
        profile?: {name?: unknown; email?: unknown; createdAt?: unknown};
        save?: ClinicSaveState;
      }
    >;

    const users: AdminClinicUserRecord[] = [];
    for (const [uid, entry] of Object.entries(rawClinics || {})) {
      if (!entry || typeof entry !== 'object') continue;
      const email =
        typeof entry.profile?.email === 'string' ? entry.profile.email : '';
      if (isAdminEmail(email)) continue;

      const name =
        typeof entry.profile?.name === 'string' && entry.profile.name.trim()
          ? entry.profile.name.trim()
          : email.split('@')[0] || uid;
      const createdAt =
        typeof entry.profile?.createdAt === 'number' &&
        Number.isFinite(entry.profile.createdAt)
          ? entry.profile.createdAt
          : 0;
      const hydratedSave = entry.save
        ? hydrateSaveFromRtdb(entry.save) ?? entry.save
        : null;

      users.push({
        uid,
        name,
        email,
        createdAt,
        save: hydratedSave,
        progressScore: getProgressScore(hydratedSave),
      });
    }

    return {users, permissionDenied: false};
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return {users: [], permissionDenied: true};
    }
    return {
      users: [],
      permissionDenied: false,
      errorMessage: err instanceof Error ? err.message : 'Failed to load users',
    };
  }
}

export async function sendTechPasswordReset(
  email: string,
  lang: 'ar' | 'en' = 'ar'
): Promise<void> {
  auth.languageCode = lang;
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logoutTechAccount(): Promise<void> {
  await signOut(auth);
}
