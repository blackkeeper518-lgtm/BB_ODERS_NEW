import { APPEARANCE_SCOPE_KEY, DEFAULT_APPEARANCE, normalizeAppearanceDocument, normalizeGlobalAppearanceData, resolveAppearanceTokens, type AppearanceDocument, type AppearanceGroup, type GlobalAppearanceData } from "../../../shared/appearance";
import { projectApi } from "@/lib/server-project-client";

export const GLOBAL_APPEARANCE_EVENT = "bb-global-appearance-change";
export const GLOBAL_APPEARANCE_PREVIEW_EVENT = "bb-global-appearance-preview";
export const GLOBAL_APPEARANCE_CACHE_KEY = "bb-global-appearance-cache-v1";
export { APPEARANCE_SCOPE_KEY, DEFAULT_APPEARANCE, normalizeAppearanceDocument };
export type { AppearanceDocument, AppearanceGroup, GlobalAppearanceData };

let activeGlobalAppearancePreview: AppearanceDocument | null = null;

export function readGlobalAppearancePreview() {
  return activeGlobalAppearancePreview;
}

export function setGlobalAppearancePreview(appearance: AppearanceDocument | null) {
  activeGlobalAppearancePreview = appearance ? normalizeAppearanceDocument(appearance) : null;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(GLOBAL_APPEARANCE_PREVIEW_EVENT, { detail: activeGlobalAppearancePreview }));
  }
}

function normalizeGlobalAppearancePayload(value: unknown): GlobalAppearanceData | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const payload = value as Partial<GlobalAppearanceData>;
  if (!Array.isArray(payload.options) || !payload.settings || typeof payload.settings !== "object") return null;
  return normalizeGlobalAppearanceData(payload.options, payload.settings);
}

export function readCachedGlobalAppearance(): GlobalAppearanceData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GLOBAL_APPEARANCE_CACHE_KEY);
    return raw ? normalizeGlobalAppearancePayload(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function cacheGlobalAppearance(data: GlobalAppearanceData) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(GLOBAL_APPEARANCE_CACHE_KEY, JSON.stringify(data)); } catch { /* Cache is optional; the server remains authoritative. */ }
}

export function publishGlobalAppearanceChange(data?: GlobalAppearanceData) {
  if (typeof window === "undefined") return;
  if (data) cacheGlobalAppearance(data);
  window.dispatchEvent(new CustomEvent(GLOBAL_APPEARANCE_EVENT, { detail: data ?? null }));
}

const GLOBAL_APPEARANCE_TOKEN_NAMES = Object.keys(resolveAppearanceTokens({
  options: [],
  settings: { scope_key: APPEARANCE_SCOPE_KEY, source_preset_key: "", schema_version: 1, appearance: DEFAULT_APPEARANCE },
}));

export async function readGlobalAppearanceFromServer(): Promise<GlobalAppearanceData> {
  const response = await projectApi.appearance.read.query() as GlobalAppearanceData;
  const data = normalizeGlobalAppearancePayload(response);
  if (!data) throw new Error("Appearance server returned an invalid response");
  return data;
}

export async function saveGlobalAppearanceToServer(appearance: AppearanceDocument) {
  return projectApi.appearance.save.mutate({ appearance });
}

export function applyGlobalAppearanceTokens(data: GlobalAppearanceData) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const target = document.querySelector<HTMLElement>(".global-theme-runtime");
  if (!target) return;
  Object.entries(resolveAppearanceTokens(data)).forEach(([name, value]) => target.style.setProperty(name, value));
  root.dataset.globalAppearanceScope = APPEARANCE_SCOPE_KEY;
  root.dataset.globalAppearancePreset = data.settings.source_preset_key;
  root.dataset.globalAppearanceFrame = data.settings.appearance.layers.frame;
  root.dataset.globalButtonStyle = data.settings.appearance.layers.button_style;
  root.dataset.globalAppearanceBackgroundKey = data.settings.appearance.layers.background;
}

export function clearGlobalAppearanceTokens() {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const runtimeRoot = document.querySelector<HTMLElement>(".global-theme-runtime");
  GLOBAL_APPEARANCE_TOKEN_NAMES.forEach(name => runtimeRoot?.style.removeProperty(name));
  delete root.dataset.globalAppearanceScope;
  delete root.dataset.globalAppearancePreset;
  delete root.dataset.globalAppearanceFrame;
  delete root.dataset.globalButtonStyle;
  delete root.dataset.globalAppearanceBackgroundKey;
}
