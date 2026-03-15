"use client";

import type { Emotion } from "@/utils/emotionMapper";

export type LiveSessionRole = "teacher" | "student";

export type LiveSignalRecord = {
  id: string;
  senderId: string;
  senderName: string;
  emotion: Emotion;
  timestamp: number;
  sequence: number;
};

export type LiveParticipantRecord = {
  id: string;
  name: string;
  role: LiveSessionRole;
  lastSeen: number;
};

export type LiveSessionStateResponse = {
  ok: boolean;
  roomName: string;
  serverTime: number;
  participantsCount: number;
  participants: LiveParticipantRecord[];
  signals: LiveSignalRecord[];
};

type PresencePayload = {
  roomName: string;
  senderId: string;
  senderName: string;
  role: LiveSessionRole;
  connected?: boolean;
  timestamp?: number;
};

type SignalPayload = {
  roomName: string;
  senderId: string;
  senderName: string;
  role?: LiveSessionRole;
  emotion: Emotion;
  timestamp?: number;
  sequence?: number;
  signalId?: string;
};

async function postPayload(payload: Record<string, unknown>) {
  await fetch("/api/live-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
    keepalive: true,
  });
}

export async function sendLiveSessionPresence(payload: PresencePayload) {
  try {
    await postPayload({
      type: "presence",
      ...payload,
    });
  } catch {
    // No-op fallback: live session sync is best-effort.
  }
}

export async function sendLiveSessionSignal(payload: SignalPayload) {
  try {
    await postPayload({
      type: "signal",
      ...payload,
    });
  } catch {
    // No-op fallback: Jitsi transport can still deliver signals.
  }
}

export async function fetchLiveSessionState(roomName: string, since = 0) {
  try {
    const params = new URLSearchParams({
      room: roomName,
      since: String(Math.max(0, Math.floor(since))),
    });

    const response = await fetch(`/api/live-session?${params.toString()}`, {
      method: "GET",
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as LiveSessionStateResponse;
    return payload;
  } catch {
    return null;
  }
}
