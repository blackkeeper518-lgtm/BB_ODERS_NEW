import { afterEach, describe, expect, it, vi } from "vitest";
import { canStaffExecuteProjectQuery, checkServerProject, executeProjectQuery, getAppearanceServerStatus, readGlobalAppearance, saveGlobalAppearance } from "./supabase";

const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json" },
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("server-side global appearance reader", () => {
  it("reads only the two new tables from the configured project with the server service key", async () => {
    vi.stubEnv("APPEARANCE_SUPABASE_URL", "https://ukinvhhorxmeeksnwrdh.supabase.co");
    vi.stubEnv("APPEARANCE_SUPABASE_SERVICE_ROLE_KEY", "appearance-test-service-role");
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      requests.push({ url, init });
      return url.includes("appearance_options?")
        ? jsonResponse([{ group_key: "accent_theme", option_key: "coral", display_name: "Coral", payload: { primary: "#ff3355" }, is_enabled: true }])
        : jsonResponse([{ scope_key: "bb-store", source_preset_key: "from-db", schema_version: 1, appearance: { layers: { accent_theme: "coral" }, controls: { cardRadiusPx: 21 } }, updated_at: "2026-11-28T00:00:00Z" }]);
    });

    const result = await readGlobalAppearance();

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(requests.map(item => new URL(item.url).pathname)).toEqual(expect.arrayContaining([
      "/rest/v1/appearance_options",
      "/rest/v1/appearance_settings",
    ]));
    expect(requests.every(item => new URL(item.url).hostname === "ukinvhhorxmeeksnwrdh.supabase.co")).toBe(true);
    for (const { init } of requests) {
      const headers = new Headers(init?.headers);
      expect(headers.get("apikey")).toBe("appearance-test-service-role");
      expect(headers.get("authorization")).toBe("Bearer appearance-test-service-role");
    }
    expect(JSON.stringify(result)).not.toContain("appearance-test-service-role");
    expect(result.settings.scope_key).toBe("bb-store");
    expect(result.settings.source_preset_key).toBe("from-db");
    expect(result.settings.appearance.controls.cardRadiusPx).toBe(21);
  });

  it("does not report the project configured without the server-only key", async () => {
    vi.stubEnv("APPEARANCE_SUPABASE_SERVICE_ROLE_KEY", " ");
    expect(getAppearanceServerStatus()).toBe(false);
    await expect(readGlobalAppearance()).rejects.toThrow("Appearance server credentials are not configured");
  });

  it("writes the normalized shared setting to appearance_settings only", async () => {
    vi.stubEnv("APPEARANCE_SUPABASE_SERVICE_ROLE_KEY", "appearance-test-service-role");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse([
      { appearance: { layers: { accent_theme: "mint" }, controls: { cardRadiusPx: 48 } } },
    ], 201));

    const result = await saveGlobalAppearance({ layers: { accent_theme: "mint" }, controls: { cardRadiusPx: 900 } });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0]?.[0])).toContain("/rest/v1/appearance_settings?on_conflict=scope_key");
    expect(fetchSpy.mock.calls[0]?.[1]?.method).toBe("POST");
    expect(JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body))).toMatchObject({
      scope_key: "bb-store",
      source_preset_key: "bb-store-central-control-room",
      appearance: { layers: { accent_theme: "mint" }, controls: { cardRadiusPx: 48 } },
    });
    expect(result.appearance.controls.cardRadiusPx).toBe(48);
  });

  it("does not include the legacy app_themes table in desktop VAULT connection checks", async () => {
    vi.stubEnv("VAULT_SUPABASE_URL", "https://vault-test.supabase.co");
    vi.stubEnv("VAULT_SUPABASE_SERVICE_ROLE_KEY", "vault-test-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(null, {
      status: 200,
      headers: { "content-range": "*/0" },
    }));

    const result = await checkServerProject("vault");
    const requestedPaths = fetchSpy.mock.calls.map(([url]) => String(url));

    expect(result.results.some(item => item.table === "app_themes")).toBe(false);
    expect(requestedPaths.some(url => url.includes("app_themes"))).toBe(false);
  });

  it("keeps legacy appearance requests available only through the VAULT compatibility path for Mobile Inbox", async () => {
    vi.stubEnv("VAULT_SUPABASE_URL", "https://vault-test.supabase.co");
    vi.stubEnv("VAULT_SUPABASE_SERVICE_ROLE_KEY", "vault-test-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => jsonResponse([]));

    await executeProjectQuery({ project: "vault", table: "app_themes", method: "GET", params: { select: "theme_key", limit: "1" } });
    await executeProjectQuery({ project: "vault", table: "app_backgrounds", method: "GET", params: { select: "background_key", limit: "1" } });
    await executeProjectQuery({ project: "vault", table: "app_customization_selections", method: "POST", body: [], prefer: "resolution=merge-duplicates,return=representation" });

    const requestedUrls = fetchSpy.mock.calls.map(([url]) => String(url));
    expect(requestedUrls).toHaveLength(3);
    expect(requestedUrls.every(url => new URL(url).hostname === "vault-test.supabase.co")).toBe(true);
    expect(requestedUrls.some(url => url.includes("app_themes"))).toBe(true);
    expect(requestedUrls.some(url => url.includes("app_backgrounds"))).toBe(true);
    expect(requestedUrls.some(url => url.includes("app_customization_selections"))).toBe(true);
    await expect(executeProjectQuery({ project: "main", table: "app_themes", method: "GET" }))
      .rejects.toThrow("Supabase relation is not enabled for main");
  });

  it("preserves the Mobile Inbox staff read contract without restoring legacy appearance writes", () => {
    expect(canStaffExecuteProjectQuery({ project: "vault", table: "app_themes", method: "GET", params: {
      select: "theme_key,name,description,background_color,surface_color,primary_color,accent_color,border_style,button_style,radius,glow,motion_enabled,is_enabled,sort_order,version",
      limit: "100",
    } })).toBe(true);
    expect(canStaffExecuteProjectQuery({ project: "vault", table: "app_customization_selections", method: "GET", params: {
      select: "scope_key,asset_type,asset_key,is_active", limit: "100",
    } })).toBe(true);
    expect(canStaffExecuteProjectQuery({ project: "vault", table: "app_customization_selections", method: "POST", params: {
      on_conflict: "app_key,scope_key,asset_type",
    } })).toBe(false);
  });
});
