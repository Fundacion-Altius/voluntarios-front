/** Dual-layer caps: UX time + storage (match back multer 80 MiB + MIME). */
export const GRABAR_MAX_MS = 10 * 60 * 1000;
export const GRABAR_MAX_BYTES = 80 * 1024 * 1024;
export const GRABAR_ACCEPT_MIME = "video/mp4,video/webm,video/quicktime" as const;
export const GRABAR_ALLOWED_MIME = new Set(["video/mp4", "video/webm", "video/quicktime"]);

/**
 * Camera bubble chrome — ShiftCitizen acerca-de avatar ring shape
 * (padding gradient disc), Klaruk brand purple accents (not plain white).
 * Matches globals `--primary` / light panel primary.
 */
export const GRABAR_BUBBLE_RING_FROM = "#3d3fa8";
export const GRABAR_BUBBLE_RING_TO = "#9fa2ff";
/** Ring thickness as a fraction of bubble diameter (~3px on a 160px avatar). */
export const GRABAR_BUBBLE_RING_RATIO = 0.025;

/** Draw Loom-style circular camera inset with Klaruk gradient ring. */
export function paintGrabarCameraBubble(
  ctx: CanvasRenderingContext2D,
  camVideo: CanvasImageSource,
  canvasW: number,
  canvasH: number,
): void {
  const bubble = Math.min(canvasW, canvasH) * 0.22;
  const x = canvasW - bubble - 24;
  const y = canvasH - bubble - 24;
  const cx = x + bubble / 2;
  const cy = y + bubble / 2;
  const ring = Math.max(3, bubble * GRABAR_BUBBLE_RING_RATIO);
  const outerR = bubble / 2;
  const innerR = Math.max(1, outerR - ring);

  const grad = ctx.createLinearGradient(x, y, x + bubble, y + bubble);
  grad.addColorStop(0, GRABAR_BUBBLE_RING_FROM);
  grad.addColorStop(1, GRABAR_BUBBLE_RING_TO);

  // Outer gradient disc (= CSS padding ring behind the photo)
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Soft brand halo outside the disc
  ctx.beginPath();
  ctx.arc(cx, cy, outerR + 1.5, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(61, 63, 168, 0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(camVideo, cx - innerR, cy - innerR, innerR * 2, innerR * 2);
  ctx.restore();
}

/** Strip `;codecs=…` / parameters so MediaRecorder types match upload allowlist. */
export function normalizeVideoMime(mime: string): string {
  return mime.split(";")[0]?.trim().toLowerCase() || "";
}

export type GrabarSupport = "supported" | "unsupported";

export function detectGrabarSupport(userAgent = typeof navigator !== "undefined" ? navigator.userAgent : ""): GrabarSupport {
  const isIos = /iPhone|iPad|iPod/i.test(userAgent);
  const isSafari = /Safari/i.test(userAgent) && !/Chrome|Chromium|Edg|OPR/i.test(userAgent);
  if (isIos || isSafari) return "unsupported";

  if (typeof window === "undefined") return "unsupported";
  const md = navigator.mediaDevices;
  if (!md?.getUserMedia || !md.getDisplayMedia) return "unsupported";
  if (typeof MediaRecorder === "undefined") return "unsupported";
  if (typeof HTMLCanvasElement === "undefined") return "unsupported";
  return "supported";
}

export function formatGrabarClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

/**
 * Recording-time budget (not wall clock). When `segmentStartedAt` is null the
 * session is paused — elapsed stays at `accumulatedMs` until resume.
 */
export function computeGrabarElapsedMs(opts: {
  accumulatedMs: number;
  segmentStartedAt: number | null;
  now: number;
}): number {
  if (opts.segmentStartedAt == null) return Math.max(0, opts.accumulatedMs);
  return Math.max(0, opts.accumulatedMs + (opts.now - opts.segmentStartedAt));
}

export function assertUploadableVideo(file: File): string | null {
  const base = normalizeVideoMime(file.type);
  if (base && !GRABAR_ALLOWED_MIME.has(base)) {
    return "unsupported";
  }
  if (file.size > GRABAR_MAX_BYTES) {
    return "too_large";
  }
  return null;
}

function pickRecorderMime(): string | undefined {
  const candidates = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return undefined;
}

export type GrabarSession = {
  stop: () => void;
  pause: () => void;
  resume: () => void;
  isPaused: () => boolean;
  previewStream: MediaStream;
};

export type GrabarSessionResult = {
  blob: Blob;
  mime: string;
};

/**
 * Loom-style: display (Klaruk) + camera bubble + mic-only.
 * Rejects camera-only — display track is required.
 * The 10-minute budget counts only MediaRecorder "recording" time (pause freezes it).
 */
export async function startGrabarSession(opts: {
  onTick: (elapsedMs: number) => void;
  onPausedChange?: (paused: boolean) => void;
  onAutoStop: (result: GrabarSessionResult) => void;
  onError: (code: "display_denied" | "camera_denied" | "compose_failed") => void;
}): Promise<GrabarSession | null> {
  let displayStream: MediaStream | null = null;
  let cameraStream: MediaStream | null = null;
  let mixedStream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let raf = 0;
  let tickTimer = 0;
  /** Ms already committed while previously recording (excludes current open segment). */
  let accumulatedMs = 0;
  /** Wall-clock start of the current recording segment; null while paused. */
  let segmentStartedAt: number | null = null;
  let paused = false;
  const chunks: Blob[] = [];

  const elapsedNow = () =>
    computeGrabarElapsedMs({
      accumulatedMs,
      segmentStartedAt,
      now: Date.now(),
    });

  const cleanup = () => {
    if (raf) cancelAnimationFrame(raf);
    if (tickTimer) window.clearInterval(tickTimer);
    recorder = null;
    paused = false;
    segmentStartedAt = null;
    for (const stream of [mixedStream, displayStream, cameraStream]) {
      stream?.getTracks().forEach((t) => t.stop());
    }
    mixedStream = null;
    displayStream = null;
    cameraStream = null;
  };

  try {
    displayStream = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: "browser" } as MediaTrackConstraints,
      audio: false,
    });
  } catch {
    opts.onError("display_denied");
    cleanup();
    return null;
  }

  if (!displayStream.getVideoTracks().length) {
    opts.onError("display_denied");
    cleanup();
    return null;
  }

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 320 } },
      audio: true,
    });
  } catch {
    opts.onError("camera_denied");
    cleanup();
    return null;
  }

  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    opts.onError("compose_failed");
    cleanup();
    return null;
  }

  const screenVideo = document.createElement("video");
  screenVideo.muted = true;
  screenVideo.playsInline = true;
  screenVideo.srcObject = displayStream;
  const camVideo = document.createElement("video");
  camVideo.muted = true;
  camVideo.playsInline = true;
  camVideo.srcObject = cameraStream;

  await Promise.all([screenVideo.play(), camVideo.play()]);

  const draw = () => {
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (screenVideo.videoWidth) {
      ctx.drawImage(screenVideo, 0, 0, canvas.width, canvas.height);
    }
    if (camVideo.videoWidth) {
      paintGrabarCameraBubble(ctx, camVideo, canvas.width, canvas.height);
    }
    raf = requestAnimationFrame(draw);
  };
  draw();

  const canvasStream = canvas.captureStream(30);
  const micTracks = cameraStream.getAudioTracks();
  mixedStream = new MediaStream([...canvasStream.getVideoTracks(), ...micTracks]);

  displayStream.getVideoTracks()[0]?.addEventListener("ended", () => {
    stopAndFinish();
  });

  const mime = pickRecorderMime();
  try {
    recorder = mime ? new MediaRecorder(mixedStream, { mimeType: mime }) : new MediaRecorder(mixedStream);
  } catch {
    opts.onError("compose_failed");
    cleanup();
    return null;
  }

  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const finishWithBlob = () => {
    const type = recorder?.mimeType || mime || "video/webm";
    const blob = new Blob(chunks, { type });
    cleanup();
    opts.onAutoStop({ blob, mime: type });
  };

  const stopAndFinish = () => {
    if (!recorder) return;
    if (recorder.state === "inactive") {
      cleanup();
      return;
    }
    // Commit open segment before stop so ticks stay consistent if stop is slow.
    if (segmentStartedAt != null) {
      accumulatedMs = elapsedNow();
      segmentStartedAt = null;
    }
    recorder.onstop = finishWithBlob;
    try {
      recorder.stop();
    } catch {
      cleanup();
    }
  };

  const pause = () => {
    if (!recorder || paused || recorder.state !== "recording") return;
    try {
      recorder.pause();
    } catch {
      return;
    }
    accumulatedMs = elapsedNow();
    segmentStartedAt = null;
    paused = true;
    opts.onTick(accumulatedMs);
    opts.onPausedChange?.(true);
  };

  const resume = () => {
    if (!recorder || !paused || recorder.state !== "paused") return;
    try {
      recorder.resume();
    } catch {
      return;
    }
    segmentStartedAt = Date.now();
    paused = false;
    opts.onPausedChange?.(false);
    opts.onTick(elapsedNow());
  };

  segmentStartedAt = Date.now();
  tickTimer = window.setInterval(() => {
    const elapsed = elapsedNow();
    opts.onTick(elapsed);
    if (elapsed >= GRABAR_MAX_MS) stopAndFinish();
  }, 250);

  recorder.start(1000);

  return {
    previewStream: mixedStream,
    stop: stopAndFinish,
    pause,
    resume,
    isPaused: () => paused,
  };
}

export function blobToFile(blob: Blob, mime: string): File {
  const base = normalizeVideoMime(mime) || "video/webm";
  const allowed = GRABAR_ALLOWED_MIME.has(base) ? base : "video/webm";
  const ext = allowed.includes("mp4") ? "mp4" : allowed.includes("quicktime") ? "mov" : "webm";
  return new File([blob], `grabar-feedback.${ext}`, { type: allowed });
}
