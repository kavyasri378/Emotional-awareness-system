"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Emotion } from "@/utils/emotionMapper";

type EmotionSignal = {
  emotion: Emotion;
  timestamp: number;
  sequence: number;
};

export type SessionControlState = "idle" | "running" | "stopped";

export type RemoteEmotionSignal = {
  emotion: Emotion;
  senderId: string;
  senderName: string;
  timestamp: number;
};

export type RemoteSessionControlSignal = {
  status: SessionControlState;
  senderId: string;
  senderName: string;
  timestamp: number;
};

type JitsiMeetingProps = {
  roomName: string;
  displayName: string;
  isRunning: boolean;
  outgoingEmotionSignal: EmotionSignal | null;
  onRemoteEmotionDetected: (signal: RemoteEmotionSignal) => void;
  onRemoteSessionControl?: (signal: RemoteSessionControlSignal) => void;
  sessionControlState?: SessionControlState | null;
  onParticipantCountChange: (count: number) => void;
  onConnectionStatusChange: (status: string) => void;
};

const JITSI_SCRIPT_SRC = "https://meet.jit.si/external_api.js";
const PARTICIPANT_SYNC_INTERVAL_MS = 3000;
const MAX_TRACKED_MESSAGE_IDS = 600;

function isEmotion(value: unknown): value is Emotion {
  return (
    value === "angry" ||
    value === "disgust" ||
    value === "fear" ||
    value === "happy" ||
    value === "sad" ||
    value === "surprise" ||
    value === "neutral"
  );
}

function isSessionControlState(value: unknown): value is SessionControlState {
  return value === "idle" || value === "running" || value === "stopped";
}

function extractMessageText(payload: JitsiEventPayload): string | null {
  const asRecord = payload as Record<string, unknown>;
  const data = asRecord.data as Record<string, unknown> | undefined;

  if (typeof asRecord.text === "string") {
    return asRecord.text;
  }

  if (typeof asRecord.message === "string") {
    return asRecord.message;
  }

  if (typeof asRecord.body === "string") {
    return asRecord.body;
  }

  if (typeof data?.text === "string") {
    return data.text;
  }

  if (typeof data?.message === "string") {
    return data.message;
  }

  const eventData = data?.eventData as Record<string, unknown> | undefined;
  if (typeof eventData?.text === "string") {
    return eventData.text;
  }

  if (typeof eventData?.message === "string") {
    return eventData.message;
  }

  if (typeof eventData?.body === "string") {
    return eventData.body;
  }

  return null;
}

function extractParticipantId(payload: JitsiEventPayload): string | null {
  const asRecord = payload as Record<string, unknown>;
  const data = asRecord.data as Record<string, unknown> | undefined;
  const eventData = data?.eventData as Record<string, unknown> | undefined;
  const participant = data?.participant as Record<string, unknown> | undefined;
  const topLevelParticipant = asRecord.participant as
    | Record<string, unknown>
    | undefined;
  const topLevelEventData = asRecord.eventData as
    | Record<string, unknown>
    | undefined;

  const candidates = [
    asRecord.id,
    asRecord.participantId,
    data?.id,
    data?.participantId,
    topLevelEventData?.id,
    topLevelEventData?.participantId,
    eventData?.id,
    eventData?.participantId,
    topLevelParticipant?.id,
    topLevelParticipant?.participantId,
    participant?.id,
    participant?.participantId,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate;
    }
    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      return String(candidate);
    }
  }

  return null;
}

function extractSenderId(payload: JitsiEventPayload): string | null {
  const asRecord = payload as Record<string, unknown>;
  const senderInfo = (
    asRecord.data as Record<string, unknown> | undefined
  )?.senderInfo as Record<string, unknown> | undefined;
  const eventData = (
    asRecord.data as Record<string, unknown> | undefined
  )?.eventData as Record<string, unknown> | undefined;
  const nestedSenderInfo = eventData?.senderInfo as
    | Record<string, unknown>
    | undefined;

  if (typeof senderInfo?.id === "string") {
    return senderInfo.id;
  }

  if (typeof nestedSenderInfo?.id === "string") {
    return nestedSenderInfo.id;
  }

  if (typeof asRecord.from === "string") {
    return asRecord.from;
  }

  return null;
}

export default function JitsiMeeting({
  roomName,
  displayName,
  isRunning,
  outgoingEmotionSignal,
  onRemoteEmotionDetected,
  onRemoteSessionControl,
  sessionControlState,
  onParticipantCountChange,
  onConnectionStatusChange,
}: JitsiMeetingProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<JitsiMeetExternalAPIInstance | null>(null);
  const participantsRef = useRef<Set<string>>(new Set());
  const localParticipantIdRef = useRef<string | null>(null);
  const localParticipantJoinedRef = useRef(false);
  const lastSentSequenceRef = useRef<number>(-1);
  const lastSentControlStateRef = useRef<SessionControlState | null>(null);
  const sessionControlStateRef = useRef<SessionControlState | null>(
    sessionControlState ?? null,
  );
  const remoteEmotionHandlerRef = useRef(onRemoteEmotionDetected);
  const remoteSessionControlHandlerRef = useRef(onRemoteSessionControl);
  const messageIdSetRef = useRef<Set<string>>(new Set());
  const messageIdQueueRef = useRef<string[]>([]);
  const [scriptReady, setScriptReady] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }
    return Boolean(window.JitsiMeetExternalAPI);
  });
  const [localStatus, setLocalStatus] = useState("Preparing Jitsi meeting...");

  useEffect(() => {
    remoteEmotionHandlerRef.current = onRemoteEmotionDetected;
  }, [onRemoteEmotionDetected]);

  useEffect(() => {
    remoteSessionControlHandlerRef.current = onRemoteSessionControl;
  }, [onRemoteSessionControl]);

  useEffect(() => {
    sessionControlStateRef.current = sessionControlState ?? null;
  }, [sessionControlState]);

  const normalizedRoomName = useMemo(() => {
    const safe = roomName.trim().replace(/[^a-zA-Z0-9_-]/g, "-");
    return safe.length > 0 ? safe : "emotion-aware-classroom";
  }, [roomName]);

  const getObservedTotalParticipants = useCallback(() => {
    return participantsRef.current.size + (localParticipantJoinedRef.current ? 1 : 0);
  }, []);

  const updateParticipantCount = useCallback(
    async (api: JitsiMeetExternalAPIInstance) => {
      let helperCount: number | null = null;

      try {
        if (typeof api.getParticipantsInfo === "function") {
          const participantsResponse = await api.getParticipantsInfo();
          const participants = Array.isArray(participantsResponse)
            ? participantsResponse
            : (
                participantsResponse as
                  | { participants?: JitsiParticipantInfo[] }
                  | undefined
              )?.participants;

          if (Array.isArray(participants)) {
            const localId = localParticipantIdRef.current;
            const participantIds = participants
              .map((participant) => {
                const id = participant.participantId ?? participant.id;
                return typeof id === "string" ? id : "";
              })
              .filter((id) => id.length > 0);

            if (participantIds.length > 0) {
              if (localId) {
                participantsRef.current = new Set(
                  participantIds.filter((id) => id !== localId),
                );
              }

              const remoteIds = localId
                ? participantIds.filter((id) => id !== localId)
                : participantIds;
              helperCount = localId ? remoteIds.length + 1 : remoteIds.length;
            } else {
              helperCount = Math.max(0, participants.length);
            }
          }
        }

        if (helperCount == null && typeof api.getNumberOfParticipants === "function") {
          const rawCount = await api.getNumberOfParticipants();
          if (typeof rawCount === "number" && Number.isFinite(rawCount)) {
            helperCount = Math.max(0, Math.round(rawCount));
          } else if (typeof rawCount === "string") {
            const parsedCount = Number(rawCount);
            if (Number.isFinite(parsedCount)) {
              helperCount = Math.max(0, Math.round(parsedCount));
            }
          }
        }
      } catch {
        // Fall through to observed participant set.
      }

      const latestObservedCount = getObservedTotalParticipants();
      let nextCount =
        helperCount == null
          ? latestObservedCount
          : Math.max(helperCount, latestObservedCount);
      if (localParticipantJoinedRef.current) {
        nextCount = Math.max(nextCount, 1);
      }
      onParticipantCountChange(nextCount);
    },
    [getObservedTotalParticipants, onParticipantCountChange],
  );

  const sendStructuredMessage = useCallback(
    (
      api: JitsiMeetExternalAPIInstance,
      payload: Record<string, unknown>,
      targetParticipantId = "",
    ) => {
      const serializedPayload = JSON.stringify(payload);

      try {
        api.executeCommand("sendEndpointTextMessage", targetParticipantId, serializedPayload);
      } catch {
        // Ignore if endpoint messaging is unavailable.
      }

      try {
        api.executeCommand("sendChatMessage", serializedPayload, targetParticipantId);
      } catch {
        try {
          api.executeCommand("sendChatMessage", serializedPayload);
        } catch {
          // Ignore if chat command is unavailable.
        }
      }
    },
    [],
  );

  const sendSessionControlMessage = useCallback(
    (
      api: JitsiMeetExternalAPIInstance,
      status: SessionControlState,
      targetParticipantId = "",
    ) => {
      sendStructuredMessage(
        api,
        {
          type: "session-control",
          messageId: `control-${status}-${Date.now()}-${displayName}`,
          status,
          timestamp: Date.now(),
          senderName: displayName,
        },
        targetParticipantId,
      );
    },
    [displayName, sendStructuredMessage],
  );

  useEffect(() => {
    if (window.JitsiMeetExternalAPI) {
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${JITSI_SCRIPT_SRC}"]`,
    );

    if (existing) {
      const onLoad = () => setScriptReady(true);
      existing.addEventListener("load", onLoad);
      return () => {
        existing.removeEventListener("load", onLoad);
      };
    }

    const script = document.createElement("script");
    script.src = JITSI_SCRIPT_SRC;
    script.async = true;
    script.onload = () => setScriptReady(true);
    script.onerror = () => {
      setLocalStatus("Failed to load Jitsi API script.");
      onConnectionStatusChange("Jitsi script failed to load.");
    };
    document.body.appendChild(script);

    return () => {
      script.onload = null;
      script.onerror = null;
    };
  }, [onConnectionStatusChange]);

  useEffect(() => {
    if (!scriptReady || !containerRef.current || !window.JitsiMeetExternalAPI) {
      return;
    }

    containerRef.current.innerHTML = "";
    participantsRef.current = new Set();
    localParticipantIdRef.current = null;
    localParticipantJoinedRef.current = false;
    lastSentControlStateRef.current = null;
    messageIdSetRef.current.clear();
    messageIdQueueRef.current = [];

    const api = new window.JitsiMeetExternalAPI("meet.jit.si", {
      roomName: normalizedRoomName,
      parentNode: containerRef.current,
      width: "100%",
      height: "100%",
      configOverwrite: {
        prejoinConfig: {
          enabled: false,
        },
        startWithAudioMuted: true,
        startWithVideoMuted: true,
        disableDeepLinking: true,
        disableInviteFunctions: false,
      },
      interfaceConfigOverwrite: {
        MOBILE_APP_PROMO: false,
        SHOW_JITSI_WATERMARK: false,
        TOOLBAR_BUTTONS: [
          "microphone",
          "camera",
          "chat",
          "participants-pane",
          "invite",
          "tileview",
          "hangup",
          "settings",
          "fullscreen",
        ],
      },
      userInfo: {
        displayName,
      },
    });

    apiRef.current = api;
    onConnectionStatusChange("Joining Jitsi meeting...");

    const handleVideoConferenceJoined = (payload: JitsiEventPayload) => {
      localParticipantJoinedRef.current = true;
      localParticipantIdRef.current = extractParticipantId(payload);
      if (localParticipantIdRef.current) {
        participantsRef.current.delete(localParticipantIdRef.current);
      }
      onConnectionStatusChange(`Joined room "${normalizedRoomName}"`);
      setLocalStatus(`Live in room: ${normalizedRoomName}`);
      void updateParticipantCount(api);

      const currentControlState = sessionControlStateRef.current;
      if (currentControlState) {
        sendSessionControlMessage(api, currentControlState);
        lastSentControlStateRef.current = currentControlState;
      }
    };

    const handleVideoConferenceLeft = () => {
      localParticipantJoinedRef.current = false;
      localParticipantIdRef.current = null;
      participantsRef.current.clear();
      onParticipantCountChange(0);
      onConnectionStatusChange("Left Jitsi meeting.");
      setLocalStatus("Meeting disconnected.");
    };

    const handleParticipantJoined = (payload: JitsiEventPayload) => {
      const participantId = extractParticipantId(payload);
      if (participantId && participantId !== localParticipantIdRef.current) {
        participantsRef.current.add(participantId);
      }

      void updateParticipantCount(api);

      const currentControlState = sessionControlStateRef.current;
      if (currentControlState) {
        sendSessionControlMessage(api, currentControlState, participantId ?? "");
      }
    };

    const handleParticipantLeft = (payload: JitsiEventPayload) => {
      const participantId = extractParticipantId(payload);
      if (participantId && participantId !== localParticipantIdRef.current) {
        participantsRef.current.delete(participantId);
      }

      void updateParticipantCount(api);
    };

    const registerMessageId = (messageId: string) => {
      if (messageIdSetRef.current.has(messageId)) {
        return false;
      }

      messageIdSetRef.current.add(messageId);
      messageIdQueueRef.current.push(messageId);

      if (messageIdQueueRef.current.length > MAX_TRACKED_MESSAGE_IDS) {
        const oldest = messageIdQueueRef.current.shift();
        if (oldest) {
          messageIdSetRef.current.delete(oldest);
        }
      }

      return true;
    };

    const handleStructuredMessage = (payload: JitsiEventPayload) => {
      const senderId = extractSenderId(payload);
      if (senderId && senderId === localParticipantIdRef.current) {
        return;
      }

      const text = extractMessageText(payload);
      if (!text) {
        return;
      }

      try {
        const parsed = JSON.parse(text) as Record<string, unknown>;
        const signalTimestamp =
          typeof parsed.timestamp === "number" ? parsed.timestamp : Date.now();
        const messageId =
          typeof parsed.messageId === "string" && parsed.messageId.length > 0
            ? parsed.messageId
            : `${String(parsed.type ?? "message")}-${
                senderId ?? "unknown"
              }-${signalTimestamp}`;

        if (!registerMessageId(messageId)) {
          return;
        }

        if (parsed.type === "emotion-signal" && isEmotion(parsed.emotion)) {
          const senderName =
            typeof parsed.senderName === "string" && parsed.senderName.trim().length > 0
              ? parsed.senderName
              : "Student";
          const normalizedName = senderName
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "-");
          const senderIdentifier =
            senderId ?? `name-${normalizedName.length > 0 ? normalizedName : "student"}`;

          remoteEmotionHandlerRef.current({
            emotion: parsed.emotion,
            senderId: senderIdentifier,
            senderName,
            timestamp: signalTimestamp,
          });
          return;
        }

        if (parsed.type === "session-control" && isSessionControlState(parsed.status)) {
          const senderName =
            typeof parsed.senderName === "string" && parsed.senderName.trim().length > 0
              ? parsed.senderName
              : "Teacher";
          const normalizedName = senderName
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "-");
          const senderIdentifier =
            senderId ?? `name-${normalizedName.length > 0 ? normalizedName : "teacher"}`;

          remoteSessionControlHandlerRef.current?.({
            status: parsed.status,
            senderId: senderIdentifier,
            senderName,
            timestamp: signalTimestamp,
          });
        }
      } catch {
        // Ignore non-JSON endpoint messages.
      }
    };

    api.addListener("videoConferenceJoined", handleVideoConferenceJoined);
    api.addListener("videoConferenceLeft", handleVideoConferenceLeft);
    api.addListener("participantJoined", handleParticipantJoined);
    api.addListener("participantLeft", handleParticipantLeft);
    api.addListener("endpointTextMessageReceived", handleStructuredMessage);
    api.addListener("incomingMessage", handleStructuredMessage);
    void updateParticipantCount(api);
    const participantSyncInterval = window.setInterval(() => {
      void updateParticipantCount(api);
    }, PARTICIPANT_SYNC_INTERVAL_MS);

    return () => {
      window.clearInterval(participantSyncInterval);
      api.removeListener("videoConferenceJoined", handleVideoConferenceJoined);
      api.removeListener("videoConferenceLeft", handleVideoConferenceLeft);
      api.removeListener("participantJoined", handleParticipantJoined);
      api.removeListener("participantLeft", handleParticipantLeft);
      api.removeListener("endpointTextMessageReceived", handleStructuredMessage);
      api.removeListener("incomingMessage", handleStructuredMessage);
      api.dispose();
      apiRef.current = null;
      localParticipantJoinedRef.current = false;
      participantsRef.current.clear();
      onParticipantCountChange(0);
    };
  }, [
    displayName,
    normalizedRoomName,
    onConnectionStatusChange,
    onParticipantCountChange,
    sendSessionControlMessage,
    scriptReady,
    updateParticipantCount,
  ]);

  useEffect(() => {
    const api = apiRef.current;
    if (!api || !outgoingEmotionSignal || !isRunning) {
      return;
    }

    if (outgoingEmotionSignal.sequence === lastSentSequenceRef.current) {
      return;
    }

    sendStructuredMessage(api, {
      type: "emotion-signal",
      messageId: `emotion-${displayName}-${outgoingEmotionSignal.sequence}-${outgoingEmotionSignal.timestamp}`,
      emotion: outgoingEmotionSignal.emotion,
      timestamp: outgoingEmotionSignal.timestamp,
      senderName: displayName,
    });
    lastSentSequenceRef.current = outgoingEmotionSignal.sequence;
  }, [displayName, isRunning, outgoingEmotionSignal, sendStructuredMessage]);

  useEffect(() => {
    const api = apiRef.current;
    const status = sessionControlState ?? null;

    if (!api || !status) {
      if (!status) {
        lastSentControlStateRef.current = null;
      }
      return;
    }

    if (status === lastSentControlStateRef.current) {
      return;
    }

    sendSessionControlMessage(api, status);
    lastSentControlStateRef.current = status;
  }, [sendSessionControlMessage, sessionControlState]);

  return (
    <section className="app-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-bold tracking-tight">Class Meeting</h2>
        <span className="pill px-3 py-1 text-xs font-medium">
          {isRunning ? "Session Running" : "Session Stopped"}
        </span>
      </div>
      <p className="mb-3 text-sm text-[var(--muted-foreground)]">
        Room: <span className="font-semibold text-[var(--foreground)]">{normalizedRoomName}</span>
      </p>
      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-slate-900/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        <div ref={containerRef} className="h-[320px] w-full sm:h-[430px] xl:h-[520px]" />
      </div>
      <p className="mt-3 text-sm text-[var(--muted-foreground)]">{localStatus}</p>
    </section>
  );
}
