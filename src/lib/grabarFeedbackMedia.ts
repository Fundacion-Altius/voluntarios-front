/** Dual-layer caps: UX time + storage (match back multer 80 MiB + MIME). */
export const GRABAR_MAX_MS = 10 * 60 * 1000;
export const GRABAR_MAX_BYTES = 80 * 1024 * 1024;
export const GRABAR_ACCEPT_MIME = "video/mp4,video/webm,video/quicktime" as const;
export const GRABAR_ALLOWED_MIME = new Set(["video/mp4", "video/webm", "video/quicktime"]);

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
  previewStream: MediaStream;
};

export type GrabarSessionResult = {
  blob: Blob;
  mime: string;
};

/**
 * Loom-style: display (Klaruk) + camera bubble + mic-only.
 * Rejects camera-only — display track is required.
 */
export async function startGrabarSession(opts: {
  onTick: (elapsedMs: number) => void;
  onAutoStop: (result: GrabarSessionResult) => void;
  onError: (code: "display_denied" | "camera_denied" | "compose_failed") => void;
}): Promise<GrabarSession | null> {
  let displayStream: MediaStream | null = null;
  let cameraStream: MediaStream | null = null;
  let mixedStream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let raf = 0;
  let tickTimer = 0;
  let startedAt = 0;
  const chunks: Blob[] = [];

  const cleanup = () => {
    if (raf) cancelAnimationFrame(raf);
    if (tickTimer) window.clearInterval(tickTimer);
    recorder = null;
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
      const bubble = Math.min(canvas.width, canvas.height) * 0.22;
      const x = canvas.width - bubble - 24;
      const y = canvas.height - bubble - 24;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x + bubble / 2, y + bubble / 2, bubble / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(camVideo, x, y, bubble, bubble);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(x + bubble / 2, y + bubble / 2, bubble / 2, 0, Math.PI * 2);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 4;
      ctx.stroke();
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
    recorder.onstop = finishWithBlob;
    try {
      recorder.stop();
    } catch {
      cleanup();
    }
  };

  startedAt = Date.now();
  tickTimer = window.setInterval(() => {
    const elapsed = Date.now() - startedAt;
    opts.onTick(elapsed);
    if (elapsed >= GRABAR_MAX_MS) stopAndFinish();
  }, 250);

  recorder.start(1000);

  return {
    previewStream: mixedStream,
    stop: stopAndFinish,
  };
}

export function blobToFile(blob: Blob, mime: string): File {
  const base = normalizeVideoMime(mime) || "video/webm";
  const allowed = GRABAR_ALLOWED_MIME.has(base) ? base : "video/webm";
  const ext = allowed.includes("mp4") ? "mp4" : allowed.includes("quicktime") ? "mov" : "webm";
  return new File([blob], `grabar-feedback.${ext}`, { type: allowed });
}
