import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { interpretPolarResponse, POLAR_ORGANIZATION_ID, POLAR_BENEFIT_ID } from "../src/license";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "src/Sidebar.html"), "utf8");
const ORG = "2459ab30-d40a-47c3-8b8d-bf02513094be";
const BENEFIT = "404f705e-f686-41e3-ab2f-f7c79ce0eaef";
const CHECKOUT = "https://buy.polar.sh/polar_cl_1De67VWYFhdJREEWGMOlk3Tl4F2Vxn111ALXV35oNgO";

async function runSidebar(status: number, body: unknown) {
  const script = html.match(/<script>([\s\S]*)<\/script>/)![1];
  const start = script.indexOf("var ORG_ID");
  const end = script.indexOf("function renderState");
  const calls: { url: string; init: any }[] = [];
  const fakeFetch = async (url: string, init: any) => {
    calls.push({ url, init });
    return { status, ok: status >= 200 && status < 300, json: async () => body };
  };
  const validate = new Function("fetch", script.slice(start, end) + "; return validateWithPolar;")(fakeFetch);
  const result = await validate("KEY-123");
  return { result, calls };
}

describe("sidebar Polar validation", () => {
  it("sends key, organization_id and benefit_id", async () => {
    const { result, calls } = await runSidebar(200, { status: "granted", organization_id: ORG, benefit_id: BENEFIT });
    expect(result).toBe("valid");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.polar.sh/v1/customer-portal/license-keys/validate");
    expect(calls[0].init.method).toBe("POST");
    expect(JSON.parse(calls[0].init.body)).toEqual({ key: "KEY-123", organization_id: ORG, benefit_id: BENEFIT });
  });

  it("rejects keys from another Lanternfield product", async () => {
    const other = { status: "granted", organization_id: ORG, benefit_id: "11111111-1111-4111-8111-111111111111" };
    expect((await runSidebar(200, other)).result).toBe("invalid");
    expect((await runSidebar(404, {})).result).toBe("invalid");
    expect(interpretPolarResponse(200, other, POLAR_ORGANIZATION_ID)).toBe("invalid");
    expect(interpretPolarResponse(200, { status: "granted", benefit_id: POLAR_BENEFIT_ID })).toBe("valid");
  });

  it("links to the Pro checkout and shows the one-time price", () => {
    expect(html).toContain('href="' + CHECKOUT + '"');
    expect(html).not.toContain("CHECKOUT_URL");
    expect(html).toContain("15 USD");
  });
});
