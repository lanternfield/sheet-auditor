// Pro license rules (pure). Ported from ../shared/polar-license.ts.
// The Polar request itself is made by the sidebar in the browser (see sidebar.html),
// because a server-side HTTP call would need a sensitive external-request permission.

export const POLAR_ORGANIZATION_ID = "2459ab30-d40a-47c3-8b8d-bf02513094be";
export const POLAR_VALIDATE_URL = "https://api.polar.sh/v1/customer-portal/license-keys/validate";
export const POLAR_BENEFIT_ID = "404f705e-f686-41e3-ab2f-f7c79ce0eaef";
export const REVALIDATE_AFTER_DAYS = 7;
export const OFFLINE_GRACE_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface StoredLicense {
  key: string;
  validatedAt: number;
}

export function normalizeKey(key: unknown): string {
  return String(key ?? "").trim();
}

// Interprets Polar's HTTP answer. 404/422 = unknown key; 5xx/network = unreachable.
export function interpretPolarResponse(
  status: number,
  body: unknown,
  organizationId: string = POLAR_ORGANIZATION_ID,
  now: number = Date.now(),
): "valid" | "invalid" | "unreachable" {
  if (status === 404 || status === 422) return "invalid";
  if (status < 200 || status >= 300) return "unreachable";
  const b = (body ?? {}) as { status?: string; expires_at?: string | null; organization_id?: string; benefit_id?: string };
  const notExpired = !b.expires_at || Date.parse(b.expires_at) > now;
  const sameOrg = !b.organization_id || b.organization_id === organizationId;
  const sameBenefit = !b.benefit_id || b.benefit_id === POLAR_BENEFIT_ID;
  return b.status === "granted" && notExpired && sameOrg && sameBenefit ? "valid" : "invalid";
}

// Pro stays on while the last successful validation is at most OFFLINE_GRACE_DAYS old.
export function evaluateLicense(
  record: StoredLicense | null | undefined,
  now: number = Date.now(),
): { pro: boolean; needsRevalidation: boolean } {
  if (!record || !record.key || !record.validatedAt) return { pro: false, needsRevalidation: false };
  const age = now - record.validatedAt;
  return {
    pro: age >= 0 && age <= OFFLINE_GRACE_DAYS * DAY_MS,
    needsRevalidation: age < 0 || age > REVALIDATE_AFTER_DAYS * DAY_MS,
  };
}

// Applies the result of a revalidation reported by the sidebar.
export function applyRevalidation(
  record: StoredLicense,
  result: "valid" | "invalid" | "unreachable",
  now: number = Date.now(),
): StoredLicense | null {
  if (result === "valid") return { key: record.key, validatedAt: now };
  if (result === "invalid") return null;
  return record; // unreachable: keep until the grace period ends
}
