import {
  get,
  onDisconnect,
  onValue,
  ref,
  remove,
  set,
  update,
} from 'firebase/database';
import {rtdb, getServerNowMs} from './firebase';
import {sanitizePlayerSkin} from './data/playerSkins';
import type {
  ClinicSaveState,
  CoopPlayerShoveEvent,
  PlayerSkinConfig,
  RemotePlayerPresence,
  SharedRoomMeta,
  SharedRoomSessionState,
  TechLocation,
} from './types/radiology';

export const SHARED_ROOMS_RTDB_RULE_SNIPPET = `"sharedRooms": {
  "$roomCode": {
    ".read": "auth != null",
    "meta": {
      ".write": "auth != null && (!data.exists() || data.child('hostUid').val() === auth.uid)",
      ".validate": "newData.hasChildren(['code', 'hostUid', 'hostName', 'createdAt', 'isOpen'])"
    },
    "save": {
      ".write": "auth != null && (root.child('sharedRooms/' + $roomCode + '/meta/hostUid').val() === auth.uid || root.child('sharedRooms/' + $roomCode + '/players/' + auth.uid + '/online').val() === true)"
    },
    "session": {
      ".write": "auth != null && (root.child('sharedRooms/' + $roomCode + '/meta/hostUid').val() === auth.uid || root.child('sharedRooms/' + $roomCode + '/players/' + auth.uid + '/online').val() === true)"
    },
    "players": {
      "$uid": {
        ".write": "auth != null && (auth.uid === $uid || root.child('sharedRooms/' + $roomCode + '/meta/hostUid').val() === auth.uid)"
      }
    }
  }
}`;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateSharedRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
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

export interface SharedRoomJoinResult {
  ok: boolean;
  errorCode?:
    | 'INVALID_CODE'
    | 'NOT_FOUND'
    | 'HOST_OFFLINE'
    | 'ROOM_FULL'
    | 'PERMISSION_DENIED'
    | 'NETWORK_ERROR';
  meta?: SharedRoomMeta;
  save?: ClinicSaveState | null;
  session?: SharedRoomSessionState | null;
  players?: Record<string, RemotePlayerPresence>;
}

export async function openHostSharedRoom(params: {
  roomCode: string;
  hostUid: string;
  hostName: string;
  skin: PlayerSkinConfig;
  initialSave: ClinicSaveState;
  initialSession: SharedRoomSessionState;
}): Promise<SharedRoomJoinResult> {
  const code = normalizeRoomCode(params.roomCode);
  if (code.length < 4) return {ok: false, errorCode: 'INVALID_CODE'};

  const now = getServerNowMs();
  const meta: SharedRoomMeta = {
    code,
    hostUid: params.hostUid,
    hostName: params.hostName.trim() || 'Host',
    createdAt: now,
    isOpen: true,
    sessionVersion: now,
  };

  const hostPresence: RemotePlayerPresence = {
    uid: params.hostUid,
    name: params.hostName.trim() || 'Host',
    skin: sanitizePlayerSkin(params.skin),
    x: 0.35,
    y: 1.56,
    z: 1.58,
    yaw: 0,
    pitch: 0,
    location: 'ROOM',
    moving: false,
    online: true,
    lastSeen: now,
    isHost: true,
  };

  try {
    // 1. Write meta first so RTDB rules immediately authorize host writes to save/session/players
    await set(ref(rtdb, `sharedRooms/${code}/meta`), stripUndefined(meta));

    // 2. Register host presence & automatic disconnect cleanup
    const playerRef = ref(
      rtdb,
      `sharedRooms/${code}/players/${params.hostUid}`
    );
    const metaOpenRef = ref(rtdb, `sharedRooms/${code}/meta/isOpen`);
    await set(playerRef, stripUndefined(hostPresence));
    try {
      await onDisconnect(playerRef).remove();
      await onDisconnect(metaOpenRef).set(false);
    } catch {
      // Ignore disconnect hook failures in restricted contexts
    }

    // 3. Initialize fresh $0 / Day 1 shared clinic state + shared patient session
    await Promise.all([
      set(
        ref(rtdb, `sharedRooms/${code}/save`),
        stripUndefined({...params.initialSave, updatedAt: now})
      ),
      set(
        ref(rtdb, `sharedRooms/${code}/session`),
        stripUndefined({...params.initialSession, updatedAt: now})
      ),
    ]);

    return {
      ok: true,
      meta,
      save: params.initialSave,
      session: params.initialSession,
      players: {[params.hostUid]: hostPresence},
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return {ok: false, errorCode: 'PERMISSION_DENIED'};
    }
    return {ok: false, errorCode: 'NETWORK_ERROR'};
  }
}

export async function joinFriendSharedRoom(params: {
  roomCode: string;
  uid: string;
  name: string;
  skin: PlayerSkinConfig;
}): Promise<SharedRoomJoinResult> {
  const code = normalizeRoomCode(params.roomCode);
  if (code.length < 4) return {ok: false, errorCode: 'INVALID_CODE'};

  try {
    const snap = await get(ref(rtdb, `sharedRooms/${code}`));
    if (!snap.exists()) {
      return {ok: false, errorCode: 'NOT_FOUND'};
    }
    const raw = snap.val() as {
      meta?: SharedRoomMeta;
      save?: ClinicSaveState;
      session?: SharedRoomSessionState;
      players?: Record<string, RemotePlayerPresence>;
    };
    const meta = raw?.meta;
    if (!meta || !meta.hostUid) {
      return {ok: false, errorCode: 'NOT_FOUND'};
    }

    const now = getServerNowMs();
    const playersMap = raw.players && typeof raw.players === 'object' ? raw.players : {};
    const hostPlayer = playersMap[meta.hostUid];
    const hostAlive =
      Boolean(meta.isOpen) &&
      Boolean(hostPlayer?.online) &&
      now - (hostPlayer?.lastSeen || 0) < 90_000;

    if (!hostAlive && meta.hostUid !== params.uid) {
      return {ok: false, errorCode: 'HOST_OFFLINE'};
    }

    const activeOtherPlayers = Object.values(playersMap).filter(
      (p) =>
        p &&
        p.uid &&
        p.uid !== params.uid &&
        p.online &&
        now - (p.lastSeen || 0) < 90_000
    );
    if (activeOtherPlayers.length >= 2) {
      return {ok: false, errorCode: 'ROOM_FULL'};
    }

    const myPresence: RemotePlayerPresence = {
      uid: params.uid,
      name: params.name.trim() || 'Partner',
      skin: sanitizePlayerSkin(params.skin),
      x: -0.65,
      y: 1.56,
      z: 1.35,
      yaw: 0,
      pitch: 0,
      location: 'ROOM',
      moving: false,
      online: true,
      lastSeen: now,
      isHost: meta.hostUid === params.uid,
    };

    const myRef = ref(rtdb, `sharedRooms/${code}/players/${params.uid}`);
    await set(myRef, stripUndefined(myPresence));
    try {
      await onDisconnect(myRef).remove();
    } catch {
      // Ignore disconnect hook failures
    }

    return {
      ok: true,
      meta,
      save: raw.save ?? null,
      session: raw.session ?? null,
      players: {
        ...playersMap,
        [params.uid]: myPresence,
      },
    };
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return {ok: false, errorCode: 'PERMISSION_DENIED'};
    }
    return {ok: false, errorCode: 'NETWORK_ERROR'};
  }
}

export function subscribeToSharedRoom(
  roomCode: string,
  callbacks: {
    onMeta: (meta: SharedRoomMeta | null) => void;
    onSave: (save: ClinicSaveState | null) => void;
    onSession: (session: SharedRoomSessionState | null) => void;
    onPlayers: (players: Record<string, RemotePlayerPresence>) => void;
  }
): () => void {
  const code = normalizeRoomCode(roomCode);
  const unsubMeta = onValue(ref(rtdb, `sharedRooms/${code}/meta`), (snap) => {
    callbacks.onMeta(snap.exists() ? (snap.val() as SharedRoomMeta) : null);
  });
  const unsubSave = onValue(ref(rtdb, `sharedRooms/${code}/save`), (snap) => {
    callbacks.onSave(snap.exists() ? (snap.val() as ClinicSaveState) : null);
  });
  const unsubSession = onValue(
    ref(rtdb, `sharedRooms/${code}/session`),
    (snap) => {
      callbacks.onSession(
        snap.exists() ? (snap.val() as SharedRoomSessionState) : null
      );
    }
  );
  const unsubPlayers = onValue(
    ref(rtdb, `sharedRooms/${code}/players`),
    (snap) => {
      callbacks.onPlayers(
        snap.exists()
          ? (snap.val() as Record<string, RemotePlayerPresence>)
          : {}
      );
    }
  );

  return () => {
    unsubMeta();
    unsubSave();
    unsubSession();
    unsubPlayers();
  };
}

export async function pushSharedRoomSave(
  roomCode: string,
  save: ClinicSaveState
): Promise<boolean> {
  const code = normalizeRoomCode(roomCode);
  if (!code) return false;
  try {
    await set(
      ref(rtdb, `sharedRooms/${code}/save`),
      stripUndefined({
        ...save,
        updatedAt: save.updatedAt || Date.now(),
      })
    );
    return true;
  } catch {
    return false;
  }
}

export async function pushSharedRoomSession(
  roomCode: string,
  session: SharedRoomSessionState
): Promise<boolean> {
  const code = normalizeRoomCode(roomCode);
  if (!code) return false;
  try {
    await set(
      ref(rtdb, `sharedRooms/${code}/session`),
      stripUndefined({
        ...session,
        updatedAt: session.updatedAt || Date.now(),
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function pushSharedPlayerTransform(
  roomCode: string,
  uid: string,
  payload: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    location: TechLocation;
    moving: boolean;
  }
): void {
  const code = normalizeRoomCode(roomCode);
  if (!code || !uid) return;
  void update(ref(rtdb, `sharedRooms/${code}/players/${uid}`), {
    x: payload.x,
    y: payload.y,
    z: payload.z,
    yaw: payload.yaw,
    pitch: payload.pitch,
    location: payload.location,
    moving: payload.moving,
    online: true,
    lastSeen: getServerNowMs(),
  }).catch(() => {});
}

export function pushSharedPlayerSkin(
  roomCode: string,
  uid: string,
  skin: PlayerSkinConfig
): void {
  const code = normalizeRoomCode(roomCode);
  if (!code || !uid) return;
  void update(ref(rtdb, `sharedRooms/${code}/players/${uid}`), {
    skin: stripUndefined(sanitizePlayerSkin(skin)),
    lastSeen: getServerNowMs(),
  }).catch(() => {});
}

export function pushSharedPlayerShove(
  roomCode: string,
  attackerUid: string,
  shove: CoopPlayerShoveEvent
): void {
  const code = normalizeRoomCode(roomCode);
  if (!code || !attackerUid) return;
  void update(ref(rtdb, `sharedRooms/${code}/players/${attackerUid}`), {
    lastShove: stripUndefined(shove),
    lastSeen: getServerNowMs(),
  }).catch(() => {});
}

export async function leaveSharedRoom(
  roomCode: string,
  uid: string,
  isHost: boolean
): Promise<void> {
  const code = normalizeRoomCode(roomCode);
  if (!code || !uid) return;
  try {
    const playerRef = ref(rtdb, `sharedRooms/${code}/players/${uid}`);
    try {
      await onDisconnect(playerRef).cancel();
    } catch {
      // Ignore cancel error
    }
    await remove(playerRef);
    if (isHost) {
      const metaOpenRef = ref(rtdb, `sharedRooms/${code}/meta/isOpen`);
      try {
        await onDisconnect(metaOpenRef).cancel();
      } catch {
        // Ignore cancel error
      }
      await set(metaOpenRef, false);
    }
  } catch {
    // Ignore transient leave errors
  }
}
