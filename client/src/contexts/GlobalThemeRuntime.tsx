import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { CYBER_THEME_PRESETS, DEFAULT_CYBER_THEME, type CyberTheme } from "@/lib/theme-lab";
import { injectSkin, normalizeSkinRow, tacticalAudio, type SkinConfig, type SkinRow } from "@/lib/darkside-skin-engine";
import { APPEARANCE_ARCHITECTURE_ENABLED, APPEARANCE_EVENT, appearanceCssVars, appearanceRoomFromPath, readAppliedAppearance, syncAppliedAppearances, syncBackgroundCatalog } from "@/lib/appearance-runtime";
import { applyGlobalAppearanceTokens, cacheGlobalAppearance, clearGlobalAppearanceTokens, GLOBAL_APPEARANCE_CACHE_KEY, GLOBAL_APPEARANCE_EVENT, GLOBAL_APPEARANCE_PREVIEW_EVENT, normalizeAppearanceDocument, readCachedGlobalAppearance, readGlobalAppearanceFromServer, readGlobalAppearancePreview, type AppearanceDocument, type GlobalAppearanceData } from "@/lib/global-appearance";
import { resolveAppearanceTokens, type AppearanceOption } from "../../../shared/appearance";

const GLOBAL_THEME_KEY = "st-bb-global-theme-key-v1";
const GLOBAL_THEME_EVENT = "st-bb-global-theme-change";
const GLOBAL_THEME_PAYLOAD_KEY = "st-bb-global-theme-payload-v1";
const GLOBAL_THEME_FALLBACK_KEY = "DARKSIDE-PRIME";
const CENTRAL_THEME_KEY = "BB-STORE-CENTRAL";
const MOBILE_APPEARANCE_STORAGE_KEYS = new Set(["bb-appearance-applied-v1", "bb-appearance-background-catalog-v1"]);

export type GlobalTheme = CyberTheme & SkinConfig & { themeKey: string; description: string; textPrimary: string; textSecondary: string; fontBody: string; fontHeading: string; graphicUrl: string };
type GlobalThemeContextValue = { theme: GlobalTheme; themes: GlobalTheme[]; loading: boolean; connected: boolean; muted: boolean; selectTheme: (theme: GlobalTheme) => void; refreshThemes: () => Promise<void>; setMuted: (value: boolean) => void };
const GlobalThemeContext = createContext<GlobalThemeContextValue | null>(null);

function fallbackTheme(): GlobalTheme {
  const prime = {
    ...DEFAULT_CYBER_THEME,
    name: "DARKSIDE Prime",
    bg: "#08040f",
    surface: "#13091f",
    primary: "#ad5cff",
    accent: "#5de9ff",
    border: "neon" as CyberTheme["border"],
    button: "gradient" as CyberTheme["button"],
    radius: 10,
    glow: 20,
    motion: true,
  };
  const skin = normalizeSkinRow({ theme_key: GLOBAL_THEME_FALLBACK_KEY, name: prime.name, background_color: prime.bg, surface_color: prime.surface, primary_color: prime.primary, accent_color: prime.accent, border_style: prime.border, button_style: prime.button, radius: prime.radius, glow: prime.glow, motion_enabled: prime.motion }, 0);
  return { ...prime, ...skin, themeKey: GLOBAL_THEME_FALLBACK_KEY, description: "DARKSIDE // Signature", preset: 0 } as GlobalTheme;
}
function validHex(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}
function fromRow(row: SkinRow, index: number): GlobalTheme {
  const fallback = CYBER_THEME_PRESETS[index % CYBER_THEME_PRESETS.length] ?? DEFAULT_CYBER_THEME;
  const theme = {
    version: Number(row.version) || 1,
    preset: index,
    name: String(row.name || row.theme_key || `Theme ${index + 1}`),
    bg: String(row.background_color),
    surface: String(row.surface_color),
    primary: String(row.primary_color),
    accent: String(row.accent_color),
    border: (["gradient", "neon", "rail", "hud", "minimal"].includes(String(row.border_style)) ? String(row.border_style) : "gradient") as CyberTheme["border"],
    button: (["solid", "outline", "gradient"].includes(String(row.button_style)) ? String(row.button_style) : "solid") as CyberTheme["button"],
    radius: Number(row.radius) || 16,
    glow: Number(row.glow) || 12,
    motion: row.motion_enabled !== false,
  } satisfies CyberTheme;
  const skin = normalizeSkinRow({ ...row, theme_key: row.theme_key || `theme-${index + 1}`, background_color: theme.bg, surface_color: theme.surface, primary_color: theme.primary, accent_color: theme.accent, radius: theme.radius, glow: theme.glow, motion_enabled: theme.motion }, index);
  return { ...fallback, ...theme, ...skin, preset: index } as GlobalTheme;
}
function selectedOption(data: GlobalAppearanceData, group: string): AppearanceOption | undefined {
  const key = data.settings.appearance.layers[group as keyof typeof data.settings.appearance.layers];
  return data.options.find(option => option.group_key === group && option.option_key === key) ?? data.options.find(option => option.group_key === group);
}
function themeFromGlobalAppearance(data: GlobalAppearanceData): GlobalTheme {
  const tokens = resolveAppearanceTokens(data);
  const accent = selectedOption(data, "accent_theme");
  const controls = data.settings.appearance.controls;
  const theme = fromRow({
    theme_key: CENTRAL_THEME_KEY,
    name: accent?.display_name || "BB STORE Central",
    description: `Global appearance · scope ${data.settings.scope_key}`,
    background_color: tokens["--app-canvas"],
    surface_color: tokens["--dark-base-1"],
    primary_color: tokens["--accent-primary"],
    accent_color: tokens["--accent-secondary"],
    text_primary_color: tokens["--text-primary"],
    text_secondary_color: tokens["--text-secondary"],
    border_style: "neon",
    button_style: data.settings.appearance.layers.button_style,
    radius: controls.cardRadiusPx,
    glow: controls.cardGlowPx,
    motion_enabled: true,
  }, 0);
  return { ...theme, themeKey: CENTRAL_THEME_KEY, description: `ค่ากลาง BB STORE · ${data.settings.scope_key}` };
}

export function GlobalThemeRuntime({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const isMobileInbox = location === "/mobile-inbox";
  const [centralData, setCentralData] = useState<GlobalAppearanceData | null>(() => readCachedGlobalAppearance());
  const [themes, setThemes] = useState<GlobalTheme[]>(() => { const cached = readCachedGlobalAppearance(); return cached ? [themeFromGlobalAppearance(cached)] : [fallbackTheme()]; });
  const [activeKey, setActiveKey] = useState(() => { if (readCachedGlobalAppearance()) return CENTRAL_THEME_KEY; try { return localStorage.getItem(GLOBAL_THEME_KEY) || GLOBAL_THEME_FALLBACK_KEY; } catch { return GLOBAL_THEME_FALLBACK_KEY; } });
  const [draftAppearance, setDraftAppearance] = useState<AppearanceDocument | null>(() => readGlobalAppearancePreview());
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [appearanceVersion, setAppearanceVersion] = useState(0);
  const refreshSequence = useRef(0);
  const [muted, setMutedState] = useState(() => { try { return localStorage.getItem("darkside-audio-muted-v1") === "true"; } catch { return false; } });

  const acceptCentralAppearance = (data: GlobalAppearanceData, serverConfirmed = false) => {
    const globalTheme = themeFromGlobalAppearance(data);
    setCentralData(data);
    setThemes([globalTheme]);
    setActiveKey(CENTRAL_THEME_KEY);
    if (serverConfirmed) setConnected(true);
    tacticalAudio.preload(globalTheme);
  };

  const refreshThemes = async () => {
    const request = ++refreshSequence.current;
    setLoading(true);
    if (!isMobileInbox) {
      try {
        const data = await readGlobalAppearanceFromServer();
        if (request !== refreshSequence.current) return;
        cacheGlobalAppearance(data);
        acceptCentralAppearance(data, true);
      } catch {
        if (request !== refreshSequence.current) return;
        const cached = readCachedGlobalAppearance();
        if (cached) acceptCentralAppearance(cached);
        setConnected(false);
      } finally { if (request === refreshSequence.current) setLoading(false); }
      return;
    }

    // Keep the existing Mobile Inbox skin source/runtime unchanged; desktop never enters this branch.
    try {
      const { refreshServerProjectStatus } = await import("@/lib/server-project-client");
      const status = await refreshServerProjectStatus();
      if (request !== refreshSequence.current) return;
      if (!status.vault) { setConnected(false); return; }
      const { getSupabase } = await import("@/lib/canonical");
      const api = getSupabase("vault");
      if (request !== refreshSequence.current) return;
      if (!api) { setConnected(false); return; }
      if (APPEARANCE_ARCHITECTURE_ENABLED) {
        const synced = await syncAppliedAppearances(api);
        await syncBackgroundCatalog(api);
        if (request !== refreshSequence.current) return;
        if (synced) setAppearanceVersion(value => value + 1);
      }
      const base = await api.from("app_themes").select("theme_key,name,description,background_color,surface_color,primary_color,accent_color,border_style,button_style,radius,glow,motion_enabled,is_enabled,sort_order,version").eq("is_enabled", true).order("sort_order", { ascending: true }).limit(100);
      if (request !== refreshSequence.current) return;
      if (base.error) throw base.error;
      const rows = ((base.data ?? []) as SkinRow[]).filter(row => [row.background_color, row.surface_color, row.primary_color, row.accent_color].every(validHex));
      const catalogThemes = rows.map((row, index) => fromRow(row, index));
      const next = catalogThemes.some(item => item.themeKey === GLOBAL_THEME_FALLBACK_KEY) ? catalogThemes : [fallbackTheme(), ...catalogThemes];
      setThemes(next); setConnected(true); setActiveKey(current => next.some(item => item.themeKey === current) ? current : (next.some(item => item.themeKey === GLOBAL_THEME_FALLBACK_KEY) ? GLOBAL_THEME_FALLBACK_KEY : next[0].themeKey));
      next.forEach(item => tacticalAudio.preload(item));
    } catch { if (request === refreshSequence.current) setConnected(false); } finally { if (request === refreshSequence.current) setLoading(false); }
  };
  useEffect(() => { void refreshThemes(); }, [isMobileInbox]);
  useEffect(() => {
    const syncMobileTheme = () => { if (!isMobileInbox) return; try { setActiveKey(localStorage.getItem(GLOBAL_THEME_KEY) || GLOBAL_THEME_FALLBACK_KEY); } catch {} };
    const syncStorage = (event: StorageEvent) => {
      try { if (event.storageArea !== window.localStorage) return; } catch { return; }
      if (isMobileInbox) {
        if (event.key === GLOBAL_THEME_KEY) syncMobileTheme();
        if (event.key && MOBILE_APPEARANCE_STORAGE_KEYS.has(event.key)) setAppearanceVersion(value => value + 1);
        return;
      }
      if (event.key !== GLOBAL_APPEARANCE_CACHE_KEY || !event.newValue) return;
      const cached = readCachedGlobalAppearance();
      if (!cached) return;
      refreshSequence.current += 1;
      acceptCentralAppearance(cached);
      setLoading(false);
    };
    window.addEventListener(GLOBAL_THEME_EVENT, syncMobileTheme);
    window.addEventListener("storage", syncStorage);
    return () => { window.removeEventListener(GLOBAL_THEME_EVENT, syncMobileTheme); window.removeEventListener("storage", syncStorage); };
  }, [isMobileInbox]);
  useEffect(() => {
    const syncAppearance = () => { if (isMobileInbox) setAppearanceVersion(value => value + 1); };
    window.addEventListener(APPEARANCE_EVENT, syncAppearance);
    return () => window.removeEventListener(APPEARANCE_EVENT, syncAppearance);
  }, [isMobileInbox]);
  useEffect(() => {
    const receiveAppearance = (event: Event) => {
      if (isMobileInbox) return;
      const data = (event as CustomEvent<GlobalAppearanceData | null>).detail;
      if (!data) { void refreshThemes(); return; }
      refreshSequence.current += 1;
      acceptCentralAppearance(data, true);
      setLoading(false);
    };
    window.addEventListener(GLOBAL_APPEARANCE_EVENT, receiveAppearance);
    return () => window.removeEventListener(GLOBAL_APPEARANCE_EVENT, receiveAppearance);
  }, [isMobileInbox]);
  useEffect(() => {
    const syncPreview = () => setDraftAppearance(isMobileInbox ? null : readGlobalAppearancePreview());
    window.addEventListener(GLOBAL_APPEARANCE_PREVIEW_EVENT, syncPreview);
    syncPreview();
    return () => window.removeEventListener(GLOBAL_APPEARANCE_PREVIEW_EVENT, syncPreview);
  }, [isMobileInbox]);
  useEffect(() => {
    const isPreviewFrame = new URLSearchParams(window.location.search).get("appearancePreview") === "1";
    if (!isPreviewFrame || isMobileInbox) return;
    const receivePreview = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      if (event.data?.type !== "bb-global-appearance-preview") return;
      setDraftAppearance(event.data.appearance ? normalizeAppearanceDocument(event.data.appearance) : null);
    };
    window.addEventListener("message", receivePreview);
    return () => window.removeEventListener("message", receivePreview);
  }, [isMobileInbox]);

  const room = appearanceRoomFromPath(location);
  const roomThemeKey = isMobileInbox && APPEARANCE_ARCHITECTURE_ENABLED ? readAppliedAppearance(room).themeKey : null;
  const effectiveThemeKey = roomThemeKey ?? activeKey;
  const theme = useMemo(() => isMobileInbox
    ? themes.find(item => item.themeKey === effectiveThemeKey) ?? themes[0] ?? fallbackTheme()
    : themes[0] ?? fallbackTheme(), [effectiveThemeKey, themes, isMobileInbox, appearanceVersion]);
  useEffect(() => {
    injectSkin(theme);
    tacticalAudio.preload(theme);
    const runtimeRoot = document.querySelector<HTMLElement>(".global-theme-runtime");
    if (isMobileInbox) {
      clearGlobalAppearanceTokens();
      if (APPEARANCE_ARCHITECTURE_ENABLED) {
        const selection = readAppliedAppearance(room);
        const root = document.documentElement;
        Object.entries(appearanceCssVars(selection)).forEach(([key, value]) => root.style.setProperty(key, value));
        root.dataset.appearanceRoom = room;
        root.dataset.appearanceAtmosphere = selection.atmosphereKey;
        root.dataset.appearanceCardStyle = selection.cardStyleKey;
        root.dataset.appearanceFrame = selection.frameKey ?? "default";
        root.dataset.appearanceBackgroundKey = selection.backgroundKey;
        if (runtimeRoot) {
          runtimeRoot.dataset.visualScope = "mobile-inbox";
          runtimeRoot.dataset.visualRoom = "mobile-inbox";
        }
      }
    } else if (centralData) {
      const effectiveData = draftAppearance
        ? { ...centralData, settings: { ...centralData.settings, appearance: draftAppearance } }
        : centralData;
      applyGlobalAppearanceTokens(effectiveData);
      if (runtimeRoot) {
        runtimeRoot.dataset.visualScope = "desktop-app";
        runtimeRoot.dataset.visualProfileVersion = "global-appearance-v1";
        runtimeRoot.dataset.visualRoom = "global";
      }
    }
    try { localStorage.setItem(GLOBAL_THEME_PAYLOAD_KEY, JSON.stringify(theme)); localStorage.removeItem("st-bb-global-public-config-v1"); } catch {}
  }, [theme, room, location, appearanceVersion, centralData, draftAppearance, isMobileInbox]);
  const selectTheme = (next: GlobalTheme) => {
    if (!isMobileInbox) return;
    setActiveKey(next.themeKey); tacticalAudio.play("switch", next);
    try { localStorage.setItem(GLOBAL_THEME_KEY, next.themeKey); window.dispatchEvent(new CustomEvent(GLOBAL_THEME_EVENT)); } catch {}
  };
  const setMuted = (value: boolean) => { setMutedState(value); tacticalAudio.setMuted(value); };
  return <GlobalThemeContext.Provider value={{ theme, themes, loading, connected, selectTheme, refreshThemes, muted, setMuted }}><div className="global-theme-runtime" data-global-theme={theme.themeKey} data-visual-scope={isMobileInbox ? "mobile-inbox" : "desktop-app"}>{children}</div></GlobalThemeContext.Provider>;
}
export function useGlobalThemeRuntime() { const value = useContext(GlobalThemeContext); if (!value) throw new Error("useGlobalThemeRuntime must be used inside GlobalThemeRuntime"); return value; }
