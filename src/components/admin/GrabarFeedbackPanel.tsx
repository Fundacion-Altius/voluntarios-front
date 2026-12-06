"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  assertUploadableVideo,
  blobToFile,
  detectGrabarSupport,
  formatGrabarClock,
  GRABAR_ACCEPT_MIME,
  GRABAR_MAX_BYTES,
  GRABAR_MAX_MS,
  type GrabarSession,
  startGrabarSession,
} from "@/lib/grabarFeedbackMedia";

type Phase = "idle" | "warn" | "recording" | "preview" | "fallback";

type Props = {
  busy: boolean;
  onUploadFile: (file: File) => Promise<void>;
};

export function GrabarFeedbackPanel({ busy, onUploadFile }: Props) {
  const t = useTranslations("admin.cursos");
  const [phase, setPhase] = useState<Phase>(() =>
    detectGrabarSupport() === "supported" ? "idle" : "fallback",
  );
  const [elapsedMs, setElapsedMs] = useState(0);
  const [recordingPaused, setRecordingPaused] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [localError, setLocalError] = useState("");
  const sessionRef = useRef<GrabarSession | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      sessionRef.current?.stop();
      sessionRef.current = null;
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const clearPreview = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setPreviewUrl(null);
    setPendingFile(null);
  };

  const goFallback = (message?: string) => {
    sessionRef.current?.stop();
    sessionRef.current = null;
    clearPreview();
    setLocalError(message || "");
    setPhase("fallback");
  };

  const beginRecording = async () => {
    setLocalError("");
    setElapsedMs(0);
    setRecordingPaused(false);
    const session = await startGrabarSession({
      onTick: setElapsedMs,
      onPausedChange: setRecordingPaused,
      onAutoStop: ({ blob, mime }) => {
        sessionRef.current = null;
        setRecordingPaused(false);
        const file = blobToFile(blob, mime);
        const problem = assertUploadableVideo(file);
        if (problem === "too_large") {
          setLocalError(t("grabarTooLarge", { mb: Math.round(GRABAR_MAX_BYTES / (1024 * 1024)) }));
          setPhase("warn");
          return;
        }
        if (problem === "unsupported") {
          setLocalError(t("grabarBadMime"));
          setPhase("warn");
          return;
        }
        clearPreview();
        setPendingFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        setPhase("preview");
      },
      onError: (code) => {
        if (code === "display_denied") {
          goFallback(t("grabarNeedScreen"));
          return;
        }
        if (code === "camera_denied") {
          goFallback(t("grabarNeedCamera"));
          return;
        }
        goFallback(t("grabarComposeFailed"));
      },
    });
    if (!session) return;
    sessionRef.current = session;
    setPhase("recording");
  };

  const handleAttach = async () => {
    if (!pendingFile || busy) return;
    const problem = assertUploadableVideo(pendingFile);
    if (problem === "too_large") {
      setLocalError(t("grabarTooLarge", { mb: Math.round(GRABAR_MAX_BYTES / (1024 * 1024)) }));
      return;
    }
    if (problem === "unsupported") {
      setLocalError(t("grabarBadMime"));
      return;
    }
    try {
      await onUploadFile(pendingFile);
      clearPreview();
      setPhase(detectGrabarSupport() === "supported" ? "idle" : "fallback");
    } catch {
      // Parent page surfaces API error; keep preview for retry.
    }
  };

  const handleFileInput = async (file: File | null) => {
    if (!file) return;
    const problem = assertUploadableVideo(file);
    if (problem === "unsupported") {
      setLocalError(t("grabarBadMime"));
      return;
    }
    if (problem === "too_large") {
      setLocalError(t("grabarTooLarge", { mb: Math.round(GRABAR_MAX_BYTES / (1024 * 1024)) }));
      return;
    }
    setLocalError("");
    await onUploadFile(file);
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        className="sr-only"
        accept={GRABAR_ACCEPT_MIME}
        disabled={busy}
        data-testid="feedback-video-file"
        onChange={(e) => void handleFileInput(e.target.files?.[0] ?? null)}
      />

      {localError ? <p className="text-sm text-destructive">{localError}</p> : null}

      {phase === "idle" ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground" data-testid="grabar-bubble-corner">
            {t("grabarBubbleCorner")}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              data-testid="feedback-video-upload"
              onClick={() => fileInputRef.current?.click()}
            >
              {t("subirVideo")}
            </Button>
            <Button type="button" disabled={busy} data-testid="grabar-feedback" onClick={() => setPhase("warn")}>
              {t("grabarFeedback")}
            </Button>
          </div>
        </div>
      ) : null}

      {phase === "warn" ? (
        <div
          className="space-y-3 rounded-md border border-amber-300/60 bg-amber-50 p-4 text-sm dark:bg-amber-950/30"
          data-testid="grabar-warn"
        >
          <p className="font-medium text-foreground">{t("grabarWarnTitle")}</p>
          <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
            <li>{t("grabarWarnMinutes", { minutes: Math.round(GRABAR_MAX_MS / 60000) })}</li>
            <li>{t("grabarWarnSize", { mb: Math.round(GRABAR_MAX_BYTES / (1024 * 1024)) })}</li>
            <li>{t("grabarWarnTab")}</li>
            <li>{t("grabarWarnMic")}</li>
            <li>{t("grabarWarnComposite")}</li>
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={() => void beginRecording()}>
              {t("grabarContinuar")}
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => setPhase("idle")}>
              {t("grabarCancelar")}
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => goFallback()}>
              {t("grabarUsarUpload")}
            </Button>
          </div>
        </div>
      ) : null}

      {phase === "recording" ? (
        <div className="space-y-3 rounded-md border p-4" data-testid="grabar-recording">
          <p className="text-sm font-medium">
            {recordingPaused ? t("grabarPaused") : t("grabarRecording")}{" "}
            <span className="tabular-nums" data-testid="grabar-clock">
              {formatGrabarClock(elapsedMs)} / {formatGrabarClock(GRABAR_MAX_MS)}
            </span>
          </p>
          <p className="text-sm text-muted-foreground">
            {recordingPaused ? t("grabarPausedHint") : t("grabarRecordingHint")}
          </p>
          <div className="flex flex-wrap gap-2">
            {recordingPaused ? (
              <Button
                type="button"
                variant="secondary"
                data-testid="grabar-resume"
                onClick={() => sessionRef.current?.resume()}
              >
                {t("grabarReanudar")}
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                data-testid="grabar-pause"
                onClick={() => sessionRef.current?.pause()}
              >
                {t("grabarPausar")}
              </Button>
            )}
            <Button
              type="button"
              variant="destructive"
              data-testid="grabar-stop"
              onClick={() => sessionRef.current?.stop()}
            >
              {t("grabarDetener")}
            </Button>
          </div>
        </div>
      ) : null}

      {phase === "preview" && previewUrl ? (
        <div className="space-y-3 rounded-md border p-4" data-testid="grabar-preview">
          <p className="text-sm font-medium">{t("grabarPreview")}</p>
          <video className="max-h-64 w-full rounded-md border" controls src={previewUrl}>
            <track kind="captions" />
          </video>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={() => void handleAttach()}>
              {t("grabarAdjuntar")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                clearPreview();
                setPhase("warn");
              }}
            >
              {t("grabarRegrabar")}
            </Button>
          </div>
        </div>
      ) : null}

      {phase === "fallback" ? (
        <div
          className="space-y-3 rounded-md border border-destructive/30 bg-destructive/5 p-4"
          data-testid="grabar-fallback"
        >
          <p className="text-sm font-medium text-foreground">{t("grabarFallbackTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("grabarFallbackBody")}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={busy} onClick={() => fileInputRef.current?.click()}>
              {t("subirVideo")}
            </Button>
            {detectGrabarSupport() === "supported" ? (
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setPhase("idle")}>
                {t("grabarVolver")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
