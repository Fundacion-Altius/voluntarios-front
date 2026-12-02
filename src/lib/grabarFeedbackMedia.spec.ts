import {
  assertUploadableVideo,
  detectGrabarSupport,
  formatGrabarClock,
  GRABAR_MAX_BYTES,
} from "./grabarFeedbackMedia";

describe("grabarFeedbackMedia", () => {
  it("formats clock mm:ss", () => {
    expect(formatGrabarClock(0)).toBe("00:00");
    expect(formatGrabarClock(42_000)).toBe("00:42");
    expect(formatGrabarClock(600_000)).toBe("10:00");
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
});
