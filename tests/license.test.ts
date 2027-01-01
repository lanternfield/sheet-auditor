import { describe, it, expect } from "vitest";
import { evaluateLicense, interpretPolarResponse, applyRevalidation, POLAR_ORGANIZATION_ID } from "../src/license";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2027, 0, 1);

describe("license", () => {
  it("interprets Polar responses", () => {
    expect(interpretPolarResponse(200, { status: "granted" }, POLAR_ORGANIZATION_ID, now)).toBe("valid");
    expect(interpretPolarResponse(200, { status: "granted", expires_at: "2026-01-01T00:00:00Z" }, POLAR_ORGANIZATION_ID, now)).toBe("invalid");
    expect(interpretPolarResponse(200, { status: "revoked" }, POLAR_ORGANIZATION_ID, now)).toBe("invalid");
    expect(interpretPolarResponse(200, { status: "granted", organization_id: "other" }, POLAR_ORGANIZATION_ID, now)).toBe("invalid");
    expect(interpretPolarResponse(404, {}, POLAR_ORGANIZATION_ID, now)).toBe("invalid");
    expect(interpretPolarResponse(503, {}, POLAR_ORGANIZATION_ID, now)).toBe("unreachable");
  });

  it("revalidates after 7 days and keeps Pro for 14 days offline", () => {
    const rec = (days: number) => ({ key: "K", validatedAt: now - days * DAY });
    expect(evaluateLicense(null, now)).toEqual({ pro: false, needsRevalidation: false });
    expect(evaluateLicense(rec(3), now)).toEqual({ pro: true, needsRevalidation: false });
    expect(evaluateLicense(rec(8), now)).toEqual({ pro: true, needsRevalidation: true });
    expect(evaluateLicense(rec(13.9), now)).toEqual({ pro: true, needsRevalidation: true });
    expect(evaluateLicense(rec(15), now)).toEqual({ pro: false, needsRevalidation: true });
  });

  it("applies revalidation results", () => {
    const rec = { key: "K", validatedAt: now - 10 * DAY };
    expect(applyRevalidation(rec, "valid", now)).toEqual({ key: "K", validatedAt: now });
    expect(applyRevalidation(rec, "invalid", now)).toBeNull();
    expect(applyRevalidation(rec, "unreachable", now)).toBe(rec);
  });
});
