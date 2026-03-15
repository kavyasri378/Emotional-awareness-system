import { NextResponse } from "next/server";
import { EMOTIONS, type Emotion } from "@/utils/emotionMapper";

export const runtime = "nodejs";

const PARTICIPANT_STALE_MS = 25_000;
const ROOM_STALE_MS = 2 * 60 * 60 * 1000;
const MAX_ROOM_SIGNALS = 5000;
const MAX_RESPONSE_SIGNALS = 800;

type ParticipantRole = "teacher" | "student";

type ParticipantRecord = {
  id: string;
  name: string;
  role: ParticipantRole;
  lastSeen: number;
};

type SignalRecord = {
  id: string;
  senderId: string;
  senderName: string;
  emotion: Emotion;
  timestamp: number;
  sequence: number;
};

type RoomRecord = {
  participants: Map<string, ParticipantRecord>;
  signals: SignalRecord[];
  updatedAt: number;
};

type LiveStore = Map<string, RoomRecord>;

type LiveSessionPostBody =
  | {
      type: "presence";
      roomName: string;
      senderId: string;
      senderName: string;
      role: ParticipantRole;
      connected?: boolean;
      timestamp?: number;
    }
  | {
      type: "signal";
      roomName: string;
      senderId: string;
      senderName: string;
      role?: ParticipantRole;
      emotion: Emotion;
      timestamp?: number;
      sequence?: number;
      signalId?: string;
    };

type GlobalStoreContainer = typeof globalThis & {
  __emotionAwareLiveSessionStore?: LiveStore;
};

const globalStore = globalThis as GlobalStoreContainer;

function getStore() {
  if (!globalStore.__emotionAwareLiveSessionStore) {
    globalStore.__emotionAwareLiveSessionStore = new Map<string, RoomRecord>();
  }

  return globalStore.__emotionAwareLiveSessionStore;
}

function normalizeRoomName(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
}

function isEmotion(input: unknown): input is Emotion {
  return typeof input === "string" && EMOTIONS.includes(input as Emotion);
}

function getOrCreateRoom(store: LiveStore, roomName: string, now: number) {
  const existing = store.get(roomName);
  if (existing) {
    existing.updatedAt = now;
    return existing;
  }

  const created: RoomRecord = {
    participants: new Map<string, ParticipantRecord>(),
    signals: [],
    updatedAt: now,
  };
  store.set(roomName, created);
  return created;
}

function removeStaleData(store: LiveStore, now: number) {
  for (const [roomName, room] of store.entries()) {
    for (const [participantId, participant] of room.participants.entries()) {
      if (now - participant.lastSeen > PARTICIPANT_STALE_MS) {
        room.participants.delete(participantId);
      }
    }

    if (
      room.participants.size === 0 &&
      room.signals.length === 0 &&
      now - room.updatedAt > ROOM_STALE_MS
    ) {
      store.delete(roomName);
    }
  }
}

export async function POST(request: Request) {
  const now = Date.now();
  const store = getStore();
  removeStaleData(store, now);

  let body: LiveSessionPostBody;
  try {
    body = (await request.json()) as LiveSessionPostBody;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON body." },
      { status: 400 },
    );
  }

  if (!body || typeof body !== "object" || !("type" in body)) {
    return NextResponse.json(
      { ok: false, message: "Invalid payload." },
      { status: 400 },
    );
  }

  if (body.type === "presence") {
    const normalizedRoom = normalizeRoomName(body.roomName ?? "");
    const senderId = String(body.senderId ?? "").trim();
    const senderName = String(body.senderName ?? "").trim();
    const role: ParticipantRole =
      body.role === "teacher" ? "teacher" : "student";
    const connected = body.connected ?? true;
    const serverTimestamp = now;

    if (!normalizedRoom || !senderId || !senderName) {
      return NextResponse.json(
        { ok: false, message: "Missing roomName, senderId, or senderName." },
        { status: 400 },
      );
    }

    const room = getOrCreateRoom(store, normalizedRoom, now);

    if (!connected) {
      room.participants.delete(senderId);
    } else {
      room.participants.set(senderId, {
        id: senderId,
        name: senderName,
        role,
        lastSeen: serverTimestamp,
      });
    }

    room.updatedAt = now;
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  if (body.type === "signal") {
    const normalizedRoom = normalizeRoomName(body.roomName ?? "");
    const senderId = String(body.senderId ?? "").trim();
    const senderName = String(body.senderName ?? "").trim();
    const role: ParticipantRole =
      body.role === "teacher" ? "teacher" : "student";
    const clientTimestamp =
      typeof body.timestamp === "number" && Number.isFinite(body.timestamp)
        ? body.timestamp
        : now;
    const serverTimestamp = now;
    const sequence =
      typeof body.sequence === "number" && Number.isFinite(body.sequence)
        ? Math.max(0, Math.round(body.sequence))
        : 0;

    if (!normalizedRoom || !senderId || !senderName || !isEmotion(body.emotion)) {
      return NextResponse.json(
        { ok: false, message: "Missing or invalid signal payload fields." },
        { status: 400 },
      );
    }

    const signalId =
      typeof body.signalId === "string" && body.signalId.trim().length > 0
        ? body.signalId.trim()
        : `${senderId}-${body.emotion}-${clientTimestamp}-${sequence}`;

    const room = getOrCreateRoom(store, normalizedRoom, now);
    room.participants.set(senderId, {
      id: senderId,
      name: senderName,
      role,
      lastSeen: serverTimestamp,
    });

    room.signals.push({
      id: signalId,
      senderId,
      senderName,
      emotion: body.emotion,
      timestamp: serverTimestamp,
      sequence,
    });

    if (room.signals.length > MAX_ROOM_SIGNALS) {
      room.signals = room.signals.slice(-MAX_ROOM_SIGNALS);
    }

    room.updatedAt = now;
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json(
    { ok: false, message: "Unsupported payload type." },
    { status: 400 },
  );
}

export async function GET(request: Request) {
  const now = Date.now();
  const store = getStore();
  removeStaleData(store, now);

  const url = new URL(request.url);
  const roomParam = normalizeRoomName(url.searchParams.get("room") ?? "");
  const sinceParam = Number(url.searchParams.get("since") ?? 0);
  const since = Number.isFinite(sinceParam) ? sinceParam : 0;

  if (!roomParam) {
    return NextResponse.json(
      { ok: false, message: "Missing room query parameter." },
      { status: 400 },
    );
  }

  const room = store.get(roomParam);
  if (!room) {
    return NextResponse.json(
      {
        ok: true,
        roomName: roomParam,
        serverTime: now,
        participantsCount: 0,
        participants: [] as ParticipantRecord[],
        signals: [] as SignalRecord[],
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const participants = Array.from(room.participants.values())
    .filter((participant) => now - participant.lastSeen <= PARTICIPANT_STALE_MS)
    .sort((left, right) => right.lastSeen - left.lastSeen);

  const signals = room.signals
    .filter((signal) => signal.timestamp > since)
    .slice(-MAX_RESPONSE_SIGNALS);

  room.updatedAt = now;

  return NextResponse.json(
    {
      ok: true,
      roomName: roomParam,
      serverTime: now,
      participantsCount: participants.length,
      participants,
      signals,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
