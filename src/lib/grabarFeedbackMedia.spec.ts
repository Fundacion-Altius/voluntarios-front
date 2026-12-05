import {
  assertUploadableVideo,
  blobToFile,
  computeGrabarElapsedMs,
  detectGrabarSupport,
  formatGrabarClock,
  GRABAR_BUBBLE_RING_FROM,
  GRABAR_BUBBLE_RING_RATIO,
  GRABAR_BUBBLE_RING_TO,
  GRABAR_MAX_BYTES,
  normalizeVideoMime,
  paintGrabarCameraBubble,
} from "./grabarFeedbackMedia";

describe("grabarFeedbackMedia", () => {
  it("formats clock mm:ss", () => {
    expect(formatGrabarClock(0)).toBe("00:00");
    expect(formatGrabarClock(42_000)).toBe("00:42");
    expect(formatGrabarClock(600_000)).toBe("10:00");
  });

  it("freezes the 10-min budget while paused (recording time, not wall clock)", () => {
    const t0 = 1_000_000;
    // Recorded 30s, then paused — wall clock advancing must not increase elapsed.
    expect(
      computeGrabarElapsedMs({ accumulatedMs: 30_000, segmentStartedAt: null, now: t0 + 120_000 }),
    ).toBe(30_000);
    // Resume: open a new segment; only the open segment adds time.
    expect(
      computeGrabarElapsedMs({ accumulatedMs: 30_000, segmentStartedAt: t0, now: t0 + 5_000 }),
    ).toBe(35_000);
  });

  it("marks Safari and iPhone as unsupported", () => {
    expect(
      detectGrabarSupport(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1",
      ),
    ).toBe("unsupported");
    expect(
      detectGrabarSupport(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
      ),
    ).toBe("unsupported");
  });

  it("rejects oversized files", () => {
    const big = new File([new Uint8Array(GRABAR_MAX_BYTES + 1)], "x.webm", { type: "video/webm" });
    expect(assertUploadableVideo(big)).toBe("too_large");
  });

  it("rejects bad mime", () => {
    const bad = new File([new Uint8Array(10)], "x.gif", { type: "image/gif" });
    expect(assertUploadableVideo(bad)).toBe("unsupported");
  });

  it("accepts webm under cap", () => {
    const ok = new File([new Uint8Array(10)], "x.webm", { type: "video/webm" });
    expect(assertUploadableVideo(ok)).toBeNull();
  });

  it("normalizes MediaRecorder codec-suffixed MIME to base type", () => {
    expect(normalizeVideoMime("video/webm;codecs=vp9,opus")).toBe("video/webm");
    expect(normalizeVideoMime("video/webm;codecs=vp8,opus")).toBe("video/webm");
    expect(normalizeVideoMime(" video/mp4 ; codecs=\"avc1.42E01E\" ")).toBe("video/mp4");
  });

  it("uses Klaruk purple gradient ring tokens (not plain white)", () => {
    expect(GRABAR_BUBBLE_RING_FROM.toLowerCase()).toBe("#3d3fa8");
    expect(GRABAR_BUBBLE_RING_TO.toLowerCase()).toBe("#9fa2ff");
    expect(GRABAR_BUBBLE_RING_FROM.toLowerCase()).not.toBe("#fff");
    expect(GRABAR_BUBBLE_RING_TO.toLowerCase()).not.toBe("#ffffff");
    expect(GRABAR_BUBBLE_RING_RATIO).toBeGreaterThan(0);
  });

  it("paints camera bubble with gradient fill then clipped face", () => {
    const calls: string[] = [];
    const ctx = {
      createLinearGradient: () => {
        calls.push("gradient");
        return { addColorStop: () => undefined };
      },
      beginPath: () => calls.push("beginPath"),
      arc: () => calls.push("arc"),
      fill: () => calls.push("fill"),
      stroke: () => calls.push("stroke"),
      save: () => calls.push("save"),
      restore: () => calls.push("restore"),
      closePath: () => undefined,
      clip: () => calls.push("clip"),
      drawImage: () => calls.push("drawImage"),
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 0,
    } as unknown as CanvasRenderingContext2D;
    paintGrabarCameraBubble(ctx, {} as CanvasImageSource, 1280, 720);
    expect(calls).toContain("gradient");
    expect(calls).toContain("fill");
    expect(calls).toContain("clip");
    expect(calls).toContain("drawImage");
    expect(calls.indexOf("fill")).toBeLessThan(calls.indexOf("clip"));
  });

  it("accepts codec-suffixed webm as uploadable and strips codecs in blobToFile", () => {
    const recorded = new File([new Uint8Array(10)], "rec.webm", {
      type: "video/webm;codecs=vp9,opus",
    });
    expect(assertUploadableVideo(recorded)).toBeNull();

    const file = blobToFile(new Blob([new Uint8Array(10)], { type: "video/webm;codecs=vp9,opus" }), "video/webm;codecs=vp9,opus");
    expect(file.type).toBe("video/webm");
    expect(assertUploadableVideo(file)).toBeNull();
  });
});
