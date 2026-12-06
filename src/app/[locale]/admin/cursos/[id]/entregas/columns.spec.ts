import { formatAverage, formatSubmittedAt, trackBadgeLabel } from "./columns";

describe("entrega columns helpers", () => {
  it("formats weighted averages and blank values", () => {
    expect(formatAverage(8.5)).toBe("8.50");
    expect(formatAverage(null)).toBe("—");
    expect(formatAverage(undefined)).toBe("—");
  });

  it("formats submittedAt timestamps for locale display", () => {
    const formatted = formatSubmittedAt("2026-12-02T15:30:00.000Z", "es-ES");
    expect(formatted).toMatch(/02/);
    expect(formatted).toMatch(/12/);
    expect(formatted).toMatch(/2026/);
    expect(formatSubmittedAt("not-a-date", "es-ES")).toBe("—");
  });

  it("maps feedback tracks to labels", () => {
    const t = (key: string) => key;
    expect(trackBadgeLabel("live_viernes", t as never)).toBe("liveViernes");
    expect(trackBadgeLabel("async_eligible", t as never)).toBe("asyncElegible");
    expect(trackBadgeLabel(null, t as never)).toBeNull();
  });
});
