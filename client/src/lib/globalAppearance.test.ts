import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_APPEARANCE,
  normalizeAppearanceDocument,
  normalizeGlobalAppearanceData,
  resolveAppearanceTokens,
} from "../../../shared/appearance";
import { resolveGlobalAppearanceDataAttributes } from "./global-appearance";

const option = (group_key: string, option_key: string, payload: Record<string, unknown> = {}) => ({
  group_key,
  option_key,
  display_name: option_key,
  description: "",
  sort_order: 0,
  is_enabled: true,
  payload,
});

describe("global appearance normalization", () => {
  it("uses safe defaults and clamps controls from untrusted settings", () => {
    expect(normalizeAppearanceDocument(null)).toEqual(DEFAULT_APPEARANCE);
    expect(normalizeAppearanceDocument({
      layers: { accent_theme: "../unsafe value", frame: "corner-kit" },
      controls: { cardRadiusPx: 1000, frameTickLengthPx: 1000, backgroundOpacity: -2, menuOpacity: 5, menuBlurPx: -1, buttonGlowPx: "not-a-number" },
    })).toEqual({
      layers: { ...DEFAULT_APPEARANCE.layers, frame: "corner-kit" },
      controls: { ...DEFAULT_APPEARANCE.controls, cardRadiusPx: 48, frameTickLengthPx: 48, backgroundOpacity: 0, menuOpacity: 1, menuBlurPx: 0 },
    });
  });

  it("resolves one global document into safe desktop CSS tokens", () => {
    const data = normalizeGlobalAppearanceData([
      option("dark_base", "night", { background: "#101112", panel: "#202122", panel2: "#303132", text: "#fefefe", muted: "#a0a0a0", line: "#404142" }),
      option("accent_theme", "mint", { primary: "#12ab34", secondary: "#56cd78", tertiary: "#90ef12" }),
      option("background", "horizon", { layers: ["radial-gradient(circle at 20% 20%, #fff 0%, transparent 80%)"] }),
      option("card_material", "glass"),
      option("frame", "double"),
      option("state", "signal", { success: "#12ab34", warning: "#ffd166", danger: "#ef4444", info: "#38bdf8" }),
      option("button_style", "outline"),
      option("unknown_group", "ignored"),
    ], {
      scope_key: "some-room",
      source_preset_key: "selected-preset",
      schema_version: 3,
      appearance: { layers: { dark_base: "night", accent_theme: "mint", background: "horizon", card_material: "glass", frame: "double", state: "signal", button_style: "outline" }, controls: { cardRadiusPx: 17, frameTickLengthPx: 22, backgroundOpacity: 0.25, menuOpacity: 0.45, menuBlurPx: 9, buttonRadiusPx: 4 } },
    });
    const tokens = resolveAppearanceTokens(data);

    expect(data.settings.scope_key).toBe("bb-store");
    expect(data.settings.source_preset_key).toBe("selected-preset");
    expect(data.options).toHaveLength(7);
    expect(tokens["--app-canvas"]).toBe("#101112");
    expect(tokens["--bg"]).toBe("#101112");
    expect(tokens["--panel"]).toBe("#202122");
    expect(tokens["--panel2"]).toBe("#303132");
    expect(tokens["--text"]).toBe("#fefefe");
    expect(tokens["--muted"]).toBe("#a0a0a0");
    expect(tokens["--line"]).toBe("#404142");
    expect(tokens["--a1"]).toBe("#12ab34");
    expect(tokens["--a2"]).toBe("#56cd78");
    expect(tokens["--a3"]).toBe("#90ef12");
    expect(tokens["--success"]).toBe("#12ab34");
    expect(tokens["--card-fill"]).toBe("none");
    expect(tokens["--radius"]).toBe("17px");
    expect(tokens["--btn-radius"]).toBe("4px");
    expect(tokens["--art-opacity"]).toBe("0.25");
    expect(tokens["--accent-primary"]).toBe("#12ab34");
    expect(tokens["--app-background-layers"]).toContain("radial-gradient");
    expect(tokens["--appearance-background-base"]).toBe("#101112");
    expect(tokens["--global-primary"]).toBe("#12ab34");
    expect(tokens["--card-opacity"]).toBe("0.72");
    expect(tokens["--frame-style"]).toBe("double");
    expect(tokens["--frame-tick-length"]).toBe("22px");
    expect(tokens["--sidebar-surface"]).toBe("color-mix(in srgb, #202122 45%, transparent)");
    expect(tokens["--sidebar-blur"]).toBe("9px");
    expect(tokens["--sidebar-shadow"]).toBe("8px 0 9px color-mix(in srgb, #12ab34 8%, transparent)");
    expect(tokens["--app-background-overlay"]).toBe("rgba(2, 3, 6, 0.75)");
    expect(tokens["--button-radius"]).toBe("4px");
    expect(tokens["--global-button-style"]).toBe("outline");
  });

  it("ignores unsafe payload values and falls back when a selected option is absent", () => {
    const data = normalizeGlobalAppearanceData([
      option("dark_base", "unsafe", { background: "url(javascript:alert(1))", panel: "red; color: lime" }),
      option("background", "unsafe-bg", { layers: ["url(https://example.com/a.png)"] }),
    ], { appearance: { layers: { dark_base: "missing", background: "unsafe-bg" } } });
    const tokens = resolveAppearanceTokens(data);

    expect(tokens["--app-canvas"]).toBe("#020306");
    expect(tokens["--dark-base-1"]).toBe("#080b10");
    expect(tokens["--app-background-layers"]).toBe("none");
  });

  it("maps SQL layer IDs and allowlisted legacy motion metadata onto the root", () => {
    const layers = { dark_base: "void", accent_theme: "violet-cyan", background: "neon-rain", card_material: "gradient", frame: "rails", state: "arcade", button_style: "outline" };
    const data = normalizeGlobalAppearanceData([
      option("background", "neon-rain", { legacy_id: "neon", motion_key: "rain" }),
    ], { appearance: { layers } });

    expect(resolveGlobalAppearanceDataAttributes(data)).toMatchObject({
      "data-base": "void",
      "data-accent": "violet-cyan",
      "data-background": "neon",
      "data-card": "gradient",
      "data-frame": "rails",
      "data-buttons": "outline",
      "data-states": "arcade",
      "data-appearance-motion": "rain",
    });

    const fallback = normalizeGlobalAppearanceData([
      option("background", "hyperspace-warp", { legacy_id: "unsafe id", motion_key: "@import" }),
    ], { appearance: { layers: { background: "hyperspace-warp" } } });
    expect(resolveGlobalAppearanceDataAttributes(fallback)).toMatchObject({
      "data-background": "warp",
      "data-appearance-motion": "spin",
    });
  });
});

describe("desktop and Mobile Inbox appearance boundary", () => {
  it("keeps the legacy app_themes request only behind the Mobile Inbox branch", () => {
    const source = readFileSync(new URL("../contexts/GlobalThemeRuntime.tsx", import.meta.url), "utf8");
    const server = readFileSync(new URL("../../../server/supabase.ts", import.meta.url), "utf8");
    const desktopStart = source.indexOf("if (!isMobileInbox) {");
    const mobileStart = source.indexOf("// Keep the existing Mobile Inbox skin source/runtime unchanged; desktop never enters this branch.");
    const legacyRead = source.indexOf('api.from("app_themes")');

    expect(desktopStart).toBeGreaterThanOrEqual(0);
    expect(mobileStart).toBeGreaterThan(desktopStart);
    expect(legacyRead).toBeGreaterThan(mobileStart);
    expect(source.slice(desktopStart, mobileStart)).not.toContain("app_themes");
    expect(source.slice(mobileStart, legacyRead)).toContain("if (APPEARANCE_ARCHITECTURE_ENABLED)");
    expect(source).toContain("readAppliedAppearance(room).themeKey");
    expect(source.slice(mobileStart)).toContain("clearGlobalAppearanceTokens()");
    expect(server).toContain('"app_themes", "app_backgrounds", "app_customization_selections"');
  });

  it("does not list legacy appearance tables or expose the legacy theme editor in desktop admin UI", () => {
    const rooms = readFileSync(new URL("../components/ProjectRoomsPanel.tsx", import.meta.url), "utf8");
    const gallery = readFileSync(new URL("../pages/SecretGallery.tsx", import.meta.url), "utf8");
    const customization = readFileSync(new URL("../components/CustomizationAdmin.tsx", import.meta.url), "utf8");

    expect(rooms).not.toContain('table: "app_themes"');
    expect(rooms).not.toContain('table: "app_customization_selections"');
    expect(gallery).not.toContain('CustomizationAdmin defaultType="theme"');
    expect(customization).toContain('.filter(item => item !== "theme")');
  });

  it("applies real frame/background/button styling only inside the central desktop scope", () => {
    const styles = readFileSync(new URL("../styles/central-visual-system.css", import.meta.url), "utf8");
    const roomStyles = readFileSync(new URL("../index.css", import.meta.url), "utf8");
    const bridge = readFileSync(new URL("./global-appearance.ts", import.meta.url), "utf8");
    expect(styles).toContain('data-global-appearance-frame="ticks"');
    expect(styles).toContain('data-global-appearance-frame="bracket"');
    expect(styles).toContain('html[data-frame="rails"]');
    expect(styles).toContain('html[data-appearance-motion="sweep"]');
    expect(styles).toContain("@keyframes bb-appearance-star-drift");
    expect(styles).toContain("@keyframes bb-appearance-comet-sweep");
    expect(styles).toContain("@keyframes bb-appearance-neon-rain");
    expect(styles).toContain("@keyframes bb-appearance-warp-spin");
    expect(styles).toContain("pointer-events: none");
    expect(styles).toContain('[data-visual-scope="desktop-app"] .parcel-status-chip--green');
    expect(styles).toContain('[data-visual-scope="desktop-app"] .pill.verified');
    expect(styles).toContain("@media (prefers-reduced-motion: reduce)");
    expect(styles).toContain("animation: none !important");
    expect(styles).toContain('data-global-button-style="gradient"');
    expect(roomStyles).toContain("--app-background-overlay");
    expect(roomStyles).toContain("--appearance-background-layers");
    expect(roomStyles).not.toContain('html[data-appearance-background-key="original-space"] .global-theme-runtime .secret-gallery-page');
    expect(roomStyles).not.toContain("appearance-background-drift");
    expect(styles).toContain('[data-visual-scope="desktop-app"] [data-slot="button"]');
    expect(styles).toContain("background: var(--sidebar-surface, var(--room-surface-muted)) !important");
    expect(styles).toContain("backdrop-filter: blur(var(--sidebar-blur, 0px)) saturate(1.12)");
    expect(styles).toContain("box-shadow: var(--sidebar-shadow, none) !important");
    expect(styles).toContain(':where([data-visual-scope="mobile-inbox"]) .central-visual-button');
    expect(bridge).toContain('document.querySelector<HTMLElement>(".global-theme-runtime")');
    expect(bridge).toContain('"data-base": layers.dark_base');
    expect(bridge).toContain('"data-accent": layers.accent_theme');
    expect(bridge).toContain('"data-background": legacyId');
    expect(bridge).toContain('"data-card": layers.card_material');
    expect(bridge).toContain('"data-frame": layers.frame');
    expect(bridge).toContain('"data-buttons": layers.button_style');
    expect(bridge).toContain('"data-states": layers.state');
    expect(bridge).toContain('root.removeAttribute(name)');
    expect(bridge).toContain("target.style.setProperty(name, value)");
    expect(bridge).toContain("runtimeRoot?.style.removeProperty(name)");
    expect(bridge).not.toContain("root.style.removeProperty(name)");
  });

  it("previews unsaved drafts through the real desktop runtime and leaves Mobile Inbox isolated", () => {
    const runtime = readFileSync(new URL("../contexts/GlobalThemeRuntime.tsx", import.meta.url), "utf8");
    const bridge = readFileSync(new URL("./global-appearance.ts", import.meta.url), "utf8");
    const editor = readFileSync(new URL("../components/AppearanceControlRoom.tsx", import.meta.url), "utf8");
    const roomStyles = readFileSync(new URL("../index.css", import.meta.url), "utf8");

    expect(bridge).toContain("GLOBAL_APPEARANCE_PREVIEW_EVENT");
    expect(bridge).toContain("publishGlobalAppearanceChange");
    expect(runtime).toContain("readGlobalAppearancePreview()");
    expect(runtime).toContain("draftAppearance");
    expect(runtime).toContain("const effectiveData = draftAppearance");
    expect(runtime).toContain('event.source !== window.parent');
    expect(runtime).toContain('event.data?.type !== "bb-global-appearance-preview"');
    expect(editor).toContain("setGlobalAppearancePreview(isDirty ? draft : null)");
    expect(editor).toContain("publishGlobalAppearanceChange(savedData)");
    expect(editor).toContain("if (request !== loadSequence.current) return;\n      publishGlobalAppearanceChange(next);");
    expect(editor).not.toContain("<iframe");
    expect(editor).not.toContain("appearance-real-preview");
    expect(editor).not.toContain("/orders");
    expect(editor).not.toContain("BB-26001");
    expect(editor).toContain("function appearanceCss");
    expect(editor).toContain("function appearanceJson");
    expect(editor).toContain("bb-store-appearance.css");
    expect(editor).toContain("bb-store-appearance.json");
    expect(editor).toContain("ไม่มีข้อมูลออเดอร์หรือข้อมูลลูกค้า");
    expect(roomStyles).toContain(".appearance-control-room [data-appearance-card]");
    expect(roomStyles).not.toContain("appearance-real-preview");
    expect(editor).toContain("useEffect(() => () => setGlobalAppearancePreview(null), [])");
    expect(editor).toContain("onClick={cancelDraft}");
  });

  it("ignores unrelated storage events and keeps the last known appearance when refresh fails", () => {
    const runtime = readFileSync(new URL("../contexts/GlobalThemeRuntime.tsx", import.meta.url), "utf8");
    const bridge = readFileSync(new URL("./global-appearance.ts", import.meta.url), "utf8");
    const readFunction = bridge.slice(bridge.indexOf("export async function readGlobalAppearanceFromServer"), bridge.indexOf("export async function saveGlobalAppearanceToServer"));

    expect(runtime).toContain("event.key !== GLOBAL_APPEARANCE_CACHE_KEY");
    expect(runtime).toContain("MOBILE_APPEARANCE_STORAGE_KEYS.has(event.key)");
    expect(runtime).toContain("request !== refreshSequence.current");
    expect(runtime).toContain("if (request !== refreshSequence.current) return;\n        cacheGlobalAppearance(data);\n        acceptCentralAppearance(data, true);");
    expect(runtime).toContain("const cached = readCachedGlobalAppearance()");
    expect(runtime).not.toContain("clearGlobalAppearanceTokens();\n        setCentralData(null)");
    expect(bridge).toContain('"bb-global-appearance-cache-v1"');
    expect(bridge).toContain("readCachedGlobalAppearance");
    expect(readFunction).not.toContain("cacheGlobalAppearance");
  });

  it("ships all nine prototype backgrounds plus two optional legacy-friendly variants", () => {
    const schema = readFileSync(new URL("../../../docs/appearance-schema.sql", import.meta.url), "utf8");
    for (const name of ["Event Horizon", "Deep Void", "Nebula Drift", "Comet Trail", "Star Cluster", "Neon Rain", "Orbital Rings", "Solar Corona", "Hyperspace Warp"]) {
      expect(schema).toContain(`'${name}'`);
    }
    expect(schema).toContain("'background', 'grid', 'Signal Grid'");
    expect(schema).toContain("'background', 'quiet', 'Quiet Space'");
    expect(schema).toContain('"legacy_id":"neon","motion_key":"rain"');
    expect(schema).toContain("'comet-trail', 'comet', 'sweep'");
    expect(schema).toContain("'hyperspace-warp', 'warp', 'spin'");
    expect(schema).toContain("update public.appearance_options as current_option");
  });
});
