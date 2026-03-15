"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AlertBanner from "@/components/AlertBanner";
import AppShell from "@/components/AppShell";
import EmotionDashboard from "@/components/EmotionDashboard";
import InsightPanel from "@/components/InsightPanel";
import WebcamDetector from "@/components/WebcamDetector";
import type { RemoteEmotionSignal } from "@/components/JitsiMeeting";
import { type Emotion } from "@/utils/emotionMapper";
import {
  buildCountsFromEvents,
  buildInsightMessages,
  calculateMetrics,
  countTotalSamples,
  createEmptyEmotionCounts,
  limitEventsToWindow,
  type EmotionCountMap,
  type EmotionEvent,
  type TrendPoint,
} from "@/utils/engagementCalculator";
import {
  fetchLiveSessionState,
  sendLiveSessionPresence,
  sendLiveSessionSignal,
} from "@/utils/liveSessionApi";

const JitsiMeeting = dynamic(() => import("@/components/JitsiMeeting"), {
  ssr: false,
});

const TREND_WINDOW_MS = 60_000;
const LIVE_POLL_INTERVAL_MS = 1000;
const LIVE_PRESENCE_HEARTBEAT_MS = 5000;
const MAX_SEEN_SIGNAL_IDS = 6000;

type SessionStatus = "idle" | "running" | "stopped";

type TeacherDashboardPageProps = {
  roomName: string;
  displayName: string;
  classTitle: string;
};

type StudentActivity = {
  id: string;
  name: string;
  emotionCounts: EmotionCountMap;
  totalSignals: number;
  lastEmotion: Emotion;
  lastSeen: number;
};

type SessionSummary = {
  durationSeconds: number;
  totalSamples: number;
  engagement: number;
  confusion: number;
  distracted: number;
  studentCount: number;
  recommendations: string[];
  generatedAt: number;
};

type StatusRowProps = {
  label: string;
  value: string | number;
  tone?: "default" | "good" | "warn";
};

function formatClock(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function TeacherDashboardPage({
  roomName,
  displayName,
  classTitle,
}: TeacherDashboardPageProps) {
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>("idle");
  const [emotionCounts, setEmotionCounts] = useState<EmotionCountMap>(
    createEmptyEmotionCounts(),
  );
  const [, setRollingEvents] = useState<EmotionEvent[]>([]);
  const [trendData, setTrendData] = useState<TrendPoint[]>([]);
  const [jitsiStatus, setJitsiStatus] = useState("Connecting classroom...");
  const [jitsiParticipantCount, setJitsiParticipantCount] = useState(0);
  const [liveParticipantCount, setLiveParticipantCount] = useState(0);
  const [studentActivityMap, setStudentActivityMap] = useState<
    Record<string, StudentActivity>
  >({});
  const [sessionSummary, setSessionSummary] = useState<SessionSummary | null>(null);
  const [teacherId] = useState(
    () => `teacher-${Math.random().toString(36).slice(2, 10)}`,
  );
  const [detectorError, setDetectorError] = useState<string | null>(null);
  const [isLiveUpdating, setIsLiveUpdating] = useState(false);
  const [lastUpdateTime, setLastUpdateTime] = useState<number | null>(null);

  const sessionStartRef = useRef<number | null>(null);
  const teacherIdRef = useRef(teacherId);
  const liveSinceRef = useRef(0);
  const localSignalSequenceRef = useRef(0);
  const livePulseTimeoutRef = useRef<number | null>(null);
  const seenSignalIdsRef = useRef<Set<string>>(new Set());
  const seenSignalQueueRef = useRef<string[]>([]);

  const metrics = useMemo(() => calculateMetrics(emotionCounts), [emotionCounts]);

  const studentRows = useMemo(
    () =>
      Object.values(studentActivityMap).sort((left, right) => right.lastSeen - left.lastSeen),
    [studentActivityMap],
  );
  const effectiveParticipantCount =
    sessionStatus === "running"
      ? Math.max(1, jitsiParticipantCount, liveParticipantCount)
      : Math.max(jitsiParticipantCount, liveParticipantCount);

  const resetAnalytics = useCallback(() => {
    setEmotionCounts(createEmptyEmotionCounts());
    setRollingEvents([]);
    setTrendData([]);
    setStudentActivityMap({});
    setSessionSummary(null);
    setDetectorError(null);
    setIsLiveUpdating(false);
    setLastUpdateTime(null);
  }, []);

  const markLiveActivity = useCallback((timestamp = Date.now()) => {
    setIsLiveUpdating(true);
    setLastUpdateTime(timestamp);
    if (livePulseTimeoutRef.current) {
      window.clearTimeout(livePulseTimeoutRef.current);
    }
    livePulseTimeoutRef.current = window.setTimeout(() => {
      setIsLiveUpdating(false);
    }, 700);
  }, []);

  const recordEmotion = useCallback((emotion: Emotion) => {
    const now = Date.now();

    setEmotionCounts((previous) => ({
      ...previous,
      [emotion]: previous[emotion] + 1,
    }));

    setRollingEvents((previous) => {
      const nextWindow = limitEventsToWindow(
        [...previous, { emotion, timestamp: now }],
        TREND_WINDOW_MS,
        now,
      );
      const rollingMetrics = calculateMetrics(buildCountsFromEvents(nextWindow));
      const pointLabel = new Date(now).toLocaleTimeString([], {
        minute: "2-digit",
        second: "2-digit",
      });

      setTrendData((current) =>
        [
          ...current,
          {
            time: pointLabel,
            engagement: rollingMetrics.engagement,
            confusion: rollingMetrics.confusion,
            distracted: rollingMetrics.distracted,
          },
        ].slice(-30),
      );

      return nextWindow;
    });
  }, []);

  const registerSignalId = useCallback((signalId: string) => {
    if (seenSignalIdsRef.current.has(signalId)) {
      return false;
    }

    seenSignalIdsRef.current.add(signalId);
    seenSignalQueueRef.current.push(signalId);

    if (seenSignalQueueRef.current.length > MAX_SEEN_SIGNAL_IDS) {
      const oldest = seenSignalQueueRef.current.shift();
      if (oldest) {
        seenSignalIdsRef.current.delete(oldest);
      }
    }

    return true;
  }, []);

  const consumeRemoteEmotionSignal = useCallback(
    (signal: RemoteEmotionSignal, explicitSignalId?: string) => {
      const signalId =
        explicitSignalId ??
        `${signal.senderId}-${signal.emotion}-${signal.timestamp}-${signal.senderName}`;
      if (!registerSignalId(signalId)) {
        return;
      }

      const now = Date.now();
      recordEmotion(signal.emotion);
      setStudentActivityMap((previous) => {
        const current = previous[signal.senderId] ?? {
          id: signal.senderId,
          name: signal.senderName,
          emotionCounts: createEmptyEmotionCounts(),
          totalSignals: 0,
          lastEmotion: signal.emotion,
          lastSeen: signal.timestamp,
        };

        const nextState = {
          ...previous,
          [signal.senderId]: {
            ...current,
            name: signal.senderName,
            totalSignals: current.totalSignals + 1,
            lastEmotion: signal.emotion,
            lastSeen: signal.timestamp,
            emotionCounts: {
              ...current.emotionCounts,
              [signal.emotion]: current.emotionCounts[signal.emotion] + 1,
            },
          },
        };

        return nextState;
      });

      markLiveActivity(now);
    },
    [markLiveActivity, recordEmotion, registerSignalId],
  );

  const handleLocalEmotionDetected = useCallback(
    (emotion: Emotion) => {
      if (sessionStatus !== "running" || !roomName || !displayName) {
        return;
      }

      const timestamp = Date.now();
      localSignalSequenceRef.current += 1;
      const sequence = localSignalSequenceRef.current;
      const signalId = `local-${teacherIdRef.current}-${sequence}-${timestamp}`;

      consumeRemoteEmotionSignal(
        {
          emotion,
          senderId: teacherIdRef.current,
          senderName: displayName,
          timestamp,
        },
        signalId,
      );

      void sendLiveSessionSignal({
        roomName,
        senderId: teacherIdRef.current,
        senderName: displayName,
        role: "teacher",
        emotion,
        timestamp,
        sequence,
        signalId,
      });
    },
    [consumeRemoteEmotionSignal, displayName, roomName, sessionStatus],
  );

  const handleRemoteEmotionDetected = useCallback(
    (signal: RemoteEmotionSignal) => {
      consumeRemoteEmotionSignal(signal);
    },
    [consumeRemoteEmotionSignal],
  );

  const beginSession = () => {
    if (sessionStatus === "running") {
      return;
    }
    resetAnalytics();
    seenSignalIdsRef.current.clear();
    seenSignalQueueRef.current = [];
    localSignalSequenceRef.current = 0;
    liveSinceRef.current = Date.now();
    sessionStartRef.current = Date.now();
    setSessionStatus("running");
    setSessionSummary(null);
  };

  const stopSession = () => {
    if (sessionStatus !== "running") {
      return;
    }

    setSessionStatus("stopped");

    const durationSeconds = sessionStartRef.current
      ? Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000))
      : 0;
    const snapshotMetrics = calculateMetrics(emotionCounts);

    setSessionSummary({
      durationSeconds,
      totalSamples: countTotalSamples(emotionCounts),
      engagement: snapshotMetrics.engagement,
      confusion: snapshotMetrics.confusion,
      distracted: snapshotMetrics.distracted,
      studentCount: effectiveParticipantCount,
      recommendations: buildInsightMessages(snapshotMetrics),
      generatedAt: Date.now(),
    });
  };

  const resetSession = () => {
    setSessionStatus("idle");
    sessionStartRef.current = null;
    setJitsiParticipantCount(0);
    setLiveParticipantCount(0);
    seenSignalIdsRef.current.clear();
    seenSignalQueueRef.current = [];
    localSignalSequenceRef.current = 0;
    liveSinceRef.current = 0;
    resetAnalytics();
  };

  const exportPdfReport = async () => {
    const { jsPDF } = await import("jspdf");
    const document = new jsPDF({ unit: "pt", format: "a4" });
    const summary = sessionSummary ?? {
      durationSeconds: sessionStartRef.current
        ? Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000))
        : 0,
      totalSamples: countTotalSamples(emotionCounts),
      engagement: metrics.engagement,
      confusion: metrics.confusion,
      distracted: metrics.distracted,
      studentCount: effectiveParticipantCount,
      recommendations: buildInsightMessages(metrics),
      generatedAt: Date.now(),
    };

    let y = 44;
    const writeLine = (content: string, gap = 18) => {
      document.text(content, 40, y);
      y += gap;
    };

    document.setFontSize(18);
    writeLine("Emotion-Aware Smart Classroom Report", 26);
    document.setFontSize(11);
    writeLine(`Class Title: ${classTitle}`);
    writeLine(`Class Code: ${roomName}`);
    writeLine(`Teacher: ${displayName}`);
    writeLine(`Generated: ${new Date(summary.generatedAt).toLocaleString()}`, 24);

    document.setFontSize(13);
    writeLine("Session Metrics", 20);
    document.setFontSize(11);
    writeLine(`Duration: ${summary.durationSeconds}s`);
    writeLine(`Participants (observed): ${summary.studentCount}`);
    writeLine(`Total Samples: ${summary.totalSamples}`);
    writeLine(`Engagement: ${summary.engagement.toFixed(1)}%`);
    writeLine(`Confusion: ${summary.confusion.toFixed(1)}%`);
    writeLine(`Distracted: ${summary.distracted.toFixed(1)}%`, 24);

    document.setFontSize(13);
    writeLine("AI Recommendation Summary", 20);
    document.setFontSize(11);
    if (summary.recommendations.length === 0) {
      writeLine("No threshold alerts were triggered in this session.", 20);
    } else {
      summary.recommendations.forEach((recommendation) => writeLine(`- ${recommendation}`));
      y += 8;
    }

    document.setFontSize(13);
    writeLine("Student Activity", 20);
    document.setFontSize(11);

    if (studentRows.length === 0) {
      writeLine("No student signals received during this session.");
    } else {
      studentRows.forEach((student, index) => {
        if (y > 770) {
          document.addPage();
          y = 44;
        }
        writeLine(
          `${index + 1}. ${student.name} | Signals: ${student.totalSignals} | Last: ${
            student.lastEmotion
          } @ ${formatClock(student.lastSeen)}`,
        );
      });
    }

    const safeCode = roomName.replace(/[^a-zA-Z0-9-_]/g, "-");
    document.save(`${safeCode}-class-report.pdf`);
  };

  useEffect(() => {
    return () => {
      if (livePulseTimeoutRef.current) {
        window.clearTimeout(livePulseTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!roomName || !displayName) {
      return;
    }

    const sendPresence = (connected: boolean) =>
      sendLiveSessionPresence({
        roomName,
        senderId: teacherIdRef.current,
        senderName: displayName,
        role: "teacher",
        connected,
        timestamp: Date.now(),
      });

    void sendPresence(true);

    const heartbeatId = window.setInterval(() => {
      void sendPresence(true);
    }, LIVE_PRESENCE_HEARTBEAT_MS);

    const handleBeforeUnload = () => {
      void sendPresence(false);
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.clearInterval(heartbeatId);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      void sendPresence(false);
    };
  }, [displayName, roomName]);

  useEffect(() => {
    if (!roomName) {
      return;
    }

    let active = true;
    liveSinceRef.current = Date.now();

    const pollState = async () => {
      const snapshot = await fetchLiveSessionState(roomName, liveSinceRef.current);
      if (!active || !snapshot?.ok) {
        return;
      }

      setLiveParticipantCount(snapshot.participantsCount);

      let nextSince = liveSinceRef.current;
      if (snapshot.signals.length > 0) {
        snapshot.signals.forEach((signal) => {
          consumeRemoteEmotionSignal(
            {
              emotion: signal.emotion,
              senderId: signal.senderId,
              senderName: signal.senderName,
              timestamp: signal.timestamp,
            },
            signal.id,
          );
          nextSince = Math.max(nextSince, signal.timestamp);
        });
      }

      liveSinceRef.current = nextSince;
    };

    void pollState();
    const pollId = window.setInterval(() => {
      void pollState();
    }, LIVE_POLL_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(pollId);
    };
  }, [consumeRemoteEmotionSignal, roomName]);

  if (!roomName || !displayName) {
    return (
      <AppShell
        eyebrow="Teacher Dashboard"
        title="Missing Class Details"
        subtitle="Open Create Class page and enter class setup details before starting the dashboard."
      >
        <section className="app-card p-5 sm:p-6">
          <p className="text-sm text-[var(--muted-foreground)]">
            No active class metadata was detected for this dashboard view.
          </p>
          <Link href="/create-class" className="btn-primary mt-4 inline-flex px-4 py-2 text-sm">
            Go To Create Class
          </Link>
        </section>
      </AppShell>
    );
  }

  return (
    <AppShell
      eyebrow="Teacher Console"
      title={classTitle}
      subtitle={`Class Code: ${roomName} | Signed in as ${displayName}`}
      headerActions={
        <Link href="/create-class" className="btn-neutral btn-compact inline-flex">
          New Class
        </Link>
      }
    >
      <section className="grid gap-4">
        <article className="app-card p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                Session Control
              </p>
              <h2 className="mt-1 text-base font-bold tracking-tight sm:text-lg">
                Manage Live Class Tracking
              </h2>
            </div>
            <SessionBadge status={sessionStatus} />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={beginSession}
              className="btn-primary btn-compact"
              disabled={sessionStatus === "running"}
            >
              Start
            </button>
            <button
              type="button"
              onClick={stopSession}
              className="btn-neutral btn-compact"
              disabled={sessionStatus !== "running"}
            >
              Stop
            </button>
            <button
              type="button"
              onClick={resetSession}
              className="btn-neutral btn-compact"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => void exportPdfReport()}
              className="btn-neutral btn-compact"
              disabled={!sessionSummary}
            >
              Download PDF
            </button>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <StatusRow label="Participants" value={effectiveParticipantCount} />
            <StatusRow label="Samples" value={countTotalSamples(emotionCounts)} />
            <StatusRow
              label="Engagement"
              value={`${metrics.engagement.toFixed(1)}%`}
              tone="good"
            />
            <StatusRow
              label="Confusion"
              value={`${metrics.confusion.toFixed(1)}%`}
              tone="warn"
            />
          </div>

          <div className="mt-3 grid gap-2 lg:grid-cols-[1fr,auto] lg:items-center">
            <div className="flex items-center gap-3">
              <p className="metric-card px-3 py-2 text-sm text-[var(--muted-foreground)]">{jitsiStatus}</p>
              {sessionStatus === "running" && (
                <LiveIndicator isUpdating={isLiveUpdating} lastUpdateTime={lastUpdateTime} />
              )}
            </div>
            <p className="brand-chip rounded-lg px-3 py-2 text-xs font-semibold">
              Privacy Protected: No Face Data Stored
            </p>
          </div>
        </article>

        <section className="grid gap-4 2xl:grid-cols-[minmax(0,1.7fr),minmax(0,1fr)]">
          <div className="space-y-4">
            <JitsiMeeting
              roomName={roomName}
              displayName={displayName}
              isRunning={sessionStatus === "running"}
              outgoingEmotionSignal={null}
              onRemoteEmotionDetected={handleRemoteEmotionDetected}
              sessionControlState={sessionStatus}
              onParticipantCountChange={setJitsiParticipantCount}
              onConnectionStatusChange={setJitsiStatus}
            />
            <WebcamDetector
              isRunning={sessionStatus === "running"}
              onEmotionDetected={handleLocalEmotionDetected}
              onCameraError={setDetectorError}
            />
            <AlertBanner confusion={metrics.confusion} distracted={metrics.distracted} />
            <EmotionDashboard
              emotionCounts={emotionCounts}
              metrics={metrics}
              trendData={trendData}
            />
          </div>

          <div className="space-y-4">
            <InsightPanel metrics={metrics} />
            <StudentActivityCard students={studentRows} />
            {detectorError ? (
              <div className="app-card rounded-lg border border-[color:var(--danger)]/35 bg-[color:var(--danger)]/10 px-3 py-2 text-sm text-[color:var(--danger)]">
                {detectorError}
              </div>
            ) : null}
            {sessionSummary ? <SessionReportCard summary={sessionSummary} /> : null}
          </div>
        </section>

      </section>
    </AppShell>
  );
}

type SessionReportCardProps = {
  summary: SessionSummary;
};

function SessionReportCard({ summary }: SessionReportCardProps) {
  return (
    <article className="app-card p-4 sm:p-5">
      <h2 className="text-base font-bold tracking-tight">Session Summary</h2>
      <p className="mt-1 text-sm text-[var(--muted-foreground)]">
        Duration: {summary.durationSeconds}s | Samples: {summary.totalSamples}
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <PersonalStat label="Engagement" value={summary.engagement} />
        <PersonalStat label="Confusion" value={summary.confusion} />
        <PersonalStat label="Distracted" value={summary.distracted} />
      </div>
      <p className="mt-3 text-sm text-[var(--muted-foreground)]">
        Students observed: {summary.studentCount}
      </p>
    </article>
  );
}

type StudentActivityCardProps = {
  students: StudentActivity[];
};

function StudentActivityCard({ students }: StudentActivityCardProps) {
  return (
    <article className="app-card p-4 sm:p-5">
      <h2 className="text-base font-bold tracking-tight">Participant Activity</h2>
      {students.length > 0 ? (
        <div className="mt-3 max-h-80 overflow-auto rounded-lg border border-[var(--border)]">
          <table className="min-w-[640px] w-full text-left text-sm">
            <thead className="bg-[var(--surface-subtle)] text-xs uppercase tracking-[0.12em] text-[var(--muted-foreground)]">
              <tr>
                <th className="px-3 py-2">Student</th>
                <th className="px-3 py-2">Signals</th>
                <th className="px-3 py-2">Last Emotion</th>
                <th className="px-3 py-2">Last Seen</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id} className="border-t border-[var(--border)] even:bg-[var(--surface-subtle)]/55">
                  <td className="px-3 py-2">{student.name}</td>
                  <td className="px-3 py-2">{student.totalSignals}</td>
                  <td className="px-3 py-2 capitalize">{student.lastEmotion}</td>
                  <td className="px-3 py-2">{formatClock(student.lastSeen)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-3 text-sm text-[var(--muted-foreground)]">No student activity yet.</p>
      )}
    </article>
  );
}

type PersonalStatProps = {
  label: string;
  value: number;
};

function PersonalStat({ label, value }: PersonalStatProps) {
  return (
    <div className="metric-card px-3 py-2.5">
      <p className="text-xs uppercase tracking-[0.13em] text-[var(--muted-foreground)]">{label}</p>
      <p className="metric-card-value mt-1 text-lg">{value.toFixed(1)}%</p>
    </div>
  );
}

function StatusRow({ label, value, tone = "default" }: StatusRowProps) {
  const toneClass = {
    default: "text-[var(--foreground)]",
    good: "text-[color:var(--success)]",
    warn: "text-[color:var(--warning)]",
  };

  return (
    <div className="metric-card flex items-center justify-between gap-2 px-3 py-2">
      <p className="text-xs uppercase tracking-[0.14em] text-[var(--muted-foreground)]">{label}</p>
      <p className={`font-bold ${toneClass[tone]}`}>{value}</p>
    </div>
  );
}

function SessionBadge({ status }: { status: SessionStatus }) {
  if (status === "running") {
    return (
      <span className="pill border-[color:var(--success)]/35 bg-[color:var(--success)]/12 px-2.5 py-1 text-xs font-semibold text-[color:var(--success)]">
        Running
      </span>
    );
  }

  if (status === "stopped") {
    return (
      <span className="pill border-[color:var(--warning)]/35 bg-[color:var(--warning)]/12 px-2.5 py-1 text-xs font-semibold text-[color:var(--warning)]">
        Stopped
      </span>
    );
  }

  return <span className="pill px-2.5 py-1 text-xs font-semibold">Idle</span>;
}

type LiveIndicatorProps = {
  isUpdating: boolean;
  lastUpdateTime: number | null;
};

function LiveIndicator({ isUpdating, lastUpdateTime }: LiveIndicatorProps) {
  const formatTime = (timestamp: number | null) => {
    if (timestamp === null) return "--:--:--";
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  return (
    <div className="flex items-center gap-2">
      <span 
        className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
          isUpdating 
            ? "bg-[color:var(--success)]" 
            : "bg-[color:var(--muted-foreground)]"
        }`}
      ></span>
      <span className={`text-xs font-medium ${isUpdating ? "text-[color:var(--success)]" : "text-[var(--muted-foreground)]"}`}>
        {isUpdating ? "LIVE" : "Polling"}
      </span>
      <span className="text-xs text-[var(--muted-foreground)]">
        {formatTime(lastUpdateTime)}
      </span>
    </div>
  );
}
