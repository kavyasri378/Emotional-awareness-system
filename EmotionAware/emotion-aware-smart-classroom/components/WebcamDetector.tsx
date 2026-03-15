"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Emotion } from "@/utils/emotionMapper";

const MODEL_URL = "/models";
const DETECTION_INTERVAL_MS = 2000;

type WebcamDetectorProps = {
  isRunning: boolean;
  onEmotionDetected: (emotion: Emotion) => void;
  onCameraError: (message: string | null) => void;
};

type FaceApiModule = typeof import("face-api.js");

type NormalizedExpressions = Record<Emotion, number>;

type FaceApiExpressions = {
  angry: number;
  disgusted: number;
  fearful: number;
  happy: number;
  neutral: number;
  sad: number;
  surprised: number;
};

function normalizeExpressions(expressions: Record<string, number>): NormalizedExpressions {
  const mapped = expressions as FaceApiExpressions;

  return {
    angry: mapped.angry ?? 0,
    disgust: mapped.disgusted ?? 0,
    fear: mapped.fearful ?? 0,
    happy: mapped.happy ?? 0,
    sad: mapped.sad ?? 0,
    surprise: mapped.surprised ?? 0,
    neutral: mapped.neutral ?? 0,
  };
}

function dominantEmotion(scores: NormalizedExpressions): Emotion {
  return (Object.keys(scores) as Emotion[]).reduce((best, current) =>
    scores[current] > scores[best] ? current : best,
  );
}

export default function WebcamDetector({
  isRunning,
  onEmotionDetected,
  onCameraError,
}: WebcamDetectorProps) {
  const faceApiRef = useRef<FaceApiModule | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const detectionBusyRef = useRef(false);

  const [modelsReady, setModelsReady] = useState(false);
  const [statusText, setStatusText] = useState("Idle");
  const [lastEmotion, setLastEmotion] = useState<Emotion | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);

  const statusTone = useMemo(() => {
    if (modelError) {
      return "text-[color:var(--danger)]";
    }
    if (isRunning) {
      return "text-[color:var(--success)]";
    }
    return "text-[var(--muted-foreground)]";
  }, [isRunning, modelError]);

  const stopResources = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const runDetectionOnce = useCallback(async () => {
    const faceapi = faceApiRef.current;
    if (!faceapi || !videoRef.current || detectionBusyRef.current) {
      return;
    }

    detectionBusyRef.current = true;
    try {
      const detection = await faceapi
        .detectSingleFace(
          videoRef.current,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 }),
        )
        .withFaceExpressions();

      if (!detection?.expressions) {
        setStatusText("No face detected. Stay in frame.");
        return;
      }

      const scores = normalizeExpressions(
        detection.expressions as unknown as Record<string, number>,
      );
      const predictedEmotion = dominantEmotion(scores);

      setLastEmotion(predictedEmotion);
      setStatusText(`Detecting every ${DETECTION_INTERVAL_MS / 1000}s`);
      onEmotionDetected(predictedEmotion);
    } catch (error) {
      console.error("Emotion detection failed", error);
      setStatusText("Detection paused due to runtime error.");
      onCameraError("Emotion detection encountered a runtime issue.");
    } finally {
      detectionBusyRef.current = false;
    }
  }, [onCameraError, onEmotionDetected]);

  const startCameraAndDetection = useCallback(async () => {
    if (!videoRef.current) {
      return;
    }

    try {
      setStatusText("Starting webcam...");
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: "user",
            width: { ideal: 960 },
            height: { ideal: 540 },
          },
        });
      } catch {
        // Fallback for browsers/devices that reject preferred camera constraints.
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: true,
        });
      }

      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setStatusText(`Detecting every ${DETECTION_INTERVAL_MS / 1000}s`);
      onCameraError(null);

      await runDetectionOnce();

      intervalRef.current = setInterval(() => {
        void runDetectionOnce();
      }, DETECTION_INTERVAL_MS);
    } catch (error) {
      const domError = error as DOMException;
      let message = "Unable to access webcam. Check camera availability and permissions.";

      if (domError?.name === "NotAllowedError") {
        message = "Camera permission denied. Please allow webcam access and retry.";
      } else if (domError?.name === "NotFoundError") {
        message = "No camera found on this device.";
      } else if (domError?.name === "NotReadableError") {
        message =
          "Camera is busy in another tab/app. Close other camera streams and retry.";
      } else if (domError?.name === "OverconstrainedError") {
        message =
          "Camera constraints were not supported. Retry after reconnecting camera.";
      }

      setStatusText(message);
      onCameraError(message);
      stopResources();
    }
  }, [onCameraError, runDetectionOnce, stopResources]);

  useEffect(() => {
    let cancelled = false;

    async function loadModels() {
      try {
        setStatusText("Loading emotion models...");

        const [tfjs, faceapi] = await Promise.all([
          import("@tensorflow/tfjs"),
          import("face-api.js"),
        ]);

        faceApiRef.current = faceapi;
        await tfjs.ready();
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL),
        ]);
        if (!cancelled) {
          setModelsReady(true);
          setStatusText("Models ready");
          setModelError(null);
        }
      } catch (error) {
        console.error("Failed to load face-api models", error);
        if (!cancelled) {
          setModelError(
            "Model files are missing. Add face-api weights to /public/models and reload.",
          );
          setStatusText("Model loading failed");
          onCameraError(
            "Model files are missing. Add face-api weights to /public/models and reload.",
          );
        }
      }
    }

    void loadModels();

    return () => {
      cancelled = true;
      stopResources();
      faceApiRef.current = null;
    };
  }, [onCameraError, stopResources]);

  useEffect(() => {
    if (!modelsReady) {
      return;
    }

    if (!isRunning) {
      stopResources();
      setStatusText("Session paused");
      return;
    }

    void startCameraAndDetection();

    return () => {
      stopResources();
    };
  }, [isRunning, modelsReady, startCameraAndDetection, stopResources]);

  return (
    <section className="app-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-bold tracking-tight">Webcam Detection</h2>
        <span className="pill px-3 py-1 text-xs font-medium">
          {isRunning ? "Running" : "Stopped"}
        </span>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-slate-900/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="h-[260px] w-full scale-x-[-1] object-cover sm:h-[300px] md:h-[340px]"
        />
        {!isRunning ? (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/70 text-sm text-slate-100">
            Session stopped. Click Start Session to begin.
          </div>
        ) : null}
      </div>

      <div className="mt-3 grid gap-2 text-sm md:grid-cols-2">
        <p className={`font-medium ${statusTone}`}>{statusText}</p>
        <p className="text-[var(--muted-foreground)]">
          Last emotion:{" "}
          <span className="font-semibold text-[var(--foreground)]">
            {lastEmotion ?? "N/A"}
          </span>
        </p>
      </div>

      {modelError ? (
        <div className="mt-3 rounded-lg border border-[color:var(--danger)]/35 bg-[color:var(--danger)]/10 px-3 py-2 text-sm">
          {modelError}
        </div>
      ) : null}
    </section>
  );
}
