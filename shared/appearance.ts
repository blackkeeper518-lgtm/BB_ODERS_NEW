export const APPEARANCE_SCOPE_KEY = "bb-store";
export const APPEARANCE_GROUPS = ["dark_base", "accent_theme", "background", "card_material", "frame", "state", "button_style"] as const;
export type AppearanceGroup = (typeof APPEARANCE_GROUPS)[number];
export type AppearanceLayers = Record<AppearanceGroup, string>;
export type AppearanceControls = {
  cardRadiusPx: number;
  cardGlowPx: number;
  borderWidthPx: number;
  frameTickLengthPx: number;
  backgroundOpacity: number;
  menuOpacity: number;
  menuBlurPx: number;
  buttonRadiusPx: number;
  buttonGlowPx: number;
};
export type AppearanceDocument = { layers: AppearanceLayers; controls: AppearanceControls };
export type AppearanceOption = {
  group_key: AppearanceGroup;
  option_key: string;
  display_name: string;
  description: string;
  sort_order: number;
  is_enabled: boolean;
  payload: Record<string, unknown>;
};
export type GlobalAppearanceData = {
  options: AppearanceOption[];
  settings: { scope_key: string; source_preset_key: string; schema_version: number; appearance: AppearanceDocument; updated_at?: string | null };
};

export const DEFAULT_APPEARANCE: AppearanceDocument = {
  layers: {
    dark_base: "void",
    accent_theme: "ember-mint",
    background: "horizon",
    card_material: "gradient",
    frame: "ticks",
    state: "signal",
    button_style: "gradient",
  },
  controls: {
    cardRadiusPx: 12,
    cardGlowPx: 26,
    borderWidthPx: 1,
    frameTickLengthPx: 18,
    backgroundOpacity: 1,
    menuOpacity: 0.72,
    menuBlurPx: 14,
    buttonRadiusPx: 8,
    buttonGlowPx: 12,
  },
};

const CONTROL_LIMITS: Record<keyof AppearanceControls, [number, number]> = {
  cardRadiusPx: [0, 48],
  cardGlowPx: [0, 80],
  borderWidthPx: [0, 6],
  frameTickLengthPx: [4, 48],
  backgroundOpacity: [0, 1],
  menuOpacity: [0.3, 1],
  menuBlurPx: [0, 36],
  buttonRadiusPx: [0, 32],
  buttonGlowPx: [0, 60],
};
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const isGroup = (value: string): value is AppearanceGroup => (APPEARANCE_GROUPS as readonly string[]).includes(value);

export function normalizeAppearanceDocument(value: unknown): AppearanceDocument {
  const source = isRecord(value) ? value : {};
  const sourceLayers = isRecord(source.layers) ? source.layers : {};
  const sourceControls = isRecord(source.controls) ? source.controls : {};
  const layers = { ...DEFAULT_APPEARANCE.layers };
  for (const group of APPEARANCE_GROUPS) {
    const key = sourceLayers[group];
    if (typeof key === "string" && /^[a-z0-9][a-z0-9._-]{0,79}$/i.test(key)) layers[group] = key;
  }
  const controls = { ...DEFAULT_APPEARANCE.controls };
  for (const key of Object.keys(CONTROL_LIMITS) as Array<keyof AppearanceControls>) {
    const candidate = Number(sourceControls[key]);
    if (Number.isFinite(candidate)) {
      const [min, max] = CONTROL_LIMITS[key];
      controls[key] = Math.min(max, Math.max(min, candidate));
    }
  }
  return { layers, controls };
}

export function normalizeAppearanceOptions(value: unknown): AppearanceOption[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): AppearanceOption[] => {
    if (!isRecord(item) || typeof item.group_key !== "string" || !isGroup(item.group_key)) return [];
    if (typeof item.option_key !== "string" || !/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(item.option_key)) return [];
    const payload = isRecord(item.payload) ? item.payload : {};
    return [{
      group_key: item.group_key,
      option_key: item.option_key,
      display_name: typeof item.display_name === "string" ? item.display_name.slice(0, 120) : item.option_key,
      description: typeof item.description === "string" ? item.description.slice(0, 500) : "",
      sort_order: Number.isFinite(Number(item.sort_order)) ? Number(item.sort_order) : 0,
      is_enabled: item.is_enabled !== false,
      payload,
    }];
  }).filter(option => option.is_enabled);
}

export function normalizeGlobalAppearanceData(options: unknown, setting: unknown): GlobalAppearanceData {
  const normalizedOptions = normalizeAppearanceOptions(options);
  const row = isRecord(setting) ? setting : {};
  return {
    options: normalizedOptions,
    settings: {
      scope_key: APPEARANCE_SCOPE_KEY,
      source_preset_key: typeof row.source_preset_key === "string" ? row.source_preset_key : "bb-store-central-default",
      schema_version: Number.isInteger(Number(row.schema_version)) && Number(row.schema_version) > 0 ? Number(row.schema_version) : 1,
      appearance: normalizeAppearanceDocument(row.appearance),
      updated_at: typeof row.updated_at === "string" ? row.updated_at : null,
    },
  };
}

function safeHex(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}
function safeGradientLayers(value: unknown): string {
  if (!Array.isArray(value) || value.length > 8) return "none";
  const layers = value.filter((item): item is string => typeof item === "string").map(item => item.trim());
  if (!layers.length || layers.some(item => item.length > 400 || /url|var\(|expression|javascript|[;{}\\]/i.test(item) || !/^(?:repeating-)?(?:linear|radial|conic)-gradient\([\w\s#.,%()+/:-]+\)$/i.test(item))) return "none";
  return layers.join(", ");
}

export function findAppearanceOption(data: GlobalAppearanceData, group: AppearanceGroup): AppearanceOption | undefined {
  const key = data.settings.appearance.layers[group];
  return data.options.find(option => option.group_key === group && option.option_key === key)
    ?? data.options.find(option => option.group_key === group);
}

export function resolveAppearanceTokens(data: GlobalAppearanceData): Record<string, string> {
  const base = findAppearanceOption(data, "dark_base")?.payload ?? {};
  const accent = findAppearanceOption(data, "accent_theme")?.payload ?? {};
  const background = findAppearanceOption(data, "background")?.payload ?? {};
  const material = findAppearanceOption(data, "card_material")?.option_key ?? "gradient";
  const frame = findAppearanceOption(data, "frame")?.option_key ?? "ticks";
  const state = findAppearanceOption(data, "state")?.payload ?? {};
  const button = findAppearanceOption(data, "button_style")?.option_key ?? "gradient";
  const controls = data.settings.appearance.controls;
  const canvas = safeHex(base.background, "#020306");
  const panel = safeHex(base.panel, "#080b10");
  const panel2 = safeHex(base.panel2, "#0e131b");
  const primary = safeHex(accent.primary, "#ff4b4b");
  const secondary = safeHex(accent.secondary, "#ff9c54");
  const tertiary = safeHex(accent.tertiary, "#28d7a3");
  const foreground = safeHex(base.text, "#eff3f7");
  const muted = safeHex(base.muted, "#8993a1");
  const line = safeHex(base.line, "#202832");
  const materialOpacity = material === "glass" ? "72%" : material === "carbon" ? "96%" : "88%";
  const cardMaterialImage = material === "gradient"
    ? `linear-gradient(150deg, color-mix(in srgb, ${primary} 20%, transparent), color-mix(in srgb, ${canvas} 65%, transparent) 48%, color-mix(in srgb, ${secondary} 18%, transparent))`
    : material === "carbon" ? `linear-gradient(145deg, ${panel2}, ${panel})` : "none";
  const frameStyle = frame === "double" ? "double" : "solid";
  const stateSuccess = safeHex(state.success, tertiary);
  const stateWarning = safeHex(state.warning, "#ffd166");
  const stateDanger = safeHex(state.danger, primary);
  const stateInfo = safeHex(state.info, secondary);
  const backgroundOverlayAlpha = Number((1 - controls.backgroundOpacity).toFixed(3));
  return {
    /* Compatibility aliases used by the original BB STORE appearance stylesheet. */
    "--bg": canvas,
    "--panel": panel,
    "--panel2": panel2,
    "--text": foreground,
    "--muted": muted,
    "--line": line,
    "--a1": primary,
    "--a2": secondary,
    "--a3": tertiary,
    "--success": stateSuccess,
    "--warning": stateWarning,
    "--danger": stateDanger,
    "--info": stateInfo,
    "--card-fill": cardMaterialImage,
    "--radius": `${controls.cardRadiusPx}px`,
    "--glow": `${controls.cardGlowPx}px`,
    "--border-width": `${controls.borderWidthPx}px`,
    "--tick": `${controls.frameTickLengthPx}px`,
    "--btn-radius": `${controls.buttonRadiusPx}px`,
    "--btn-glow": `${controls.buttonGlowPx}px`,
    "--art-opacity": String(controls.backgroundOpacity),
    "--app-canvas": canvas,
    "--app-background": canvas,
    "--app-gutter": canvas,
    "--app-background-opacity": String(controls.backgroundOpacity),
    "--app-background-overlay": `rgba(2, 3, 6, ${backgroundOverlayAlpha})`,
    "--app-background-layers": safeGradientLayers(background.layers),
    "--app-background-size": typeof background.backgroundSize === "string" && /^[\w\s,%-]{1,80}$/.test(background.backgroundSize) ? background.backgroundSize : "auto",
    // Compatibility bridge for existing desktop rooms that still consume the
    // earlier global-theme and appearance background variable names.
    "--appearance-background-base": canvas,
    "--appearance-background-layers": safeGradientLayers(background.layers),
    "--appearance-background-size": typeof background.backgroundSize === "string" && /^[\w\s,%-]{1,80}$/.test(background.backgroundSize) ? background.backgroundSize : "auto",
    "--global-bg": canvas,
    "--global-surface": panel,
    "--global-primary": primary,
    "--global-accent": secondary,
    "--global-text": foreground,
    "--global-text-muted": muted,
    "--global-border": line,
    "--global-radius": `${controls.cardRadiusPx}px`,
    "--global-glow": `${controls.cardGlowPx}px`,
    "--dark-base-0": canvas,
    "--dark-base-1": panel,
    "--dark-base-2": panel2,
    "--room-surface": `color-mix(in srgb, ${panel} 88%, transparent)`,
    "--room-surface-muted": `color-mix(in srgb, ${canvas} 92%, transparent)`,
    "--room-surface-raised": panel2,
    "--panel-surface": `color-mix(in srgb, ${panel} ${materialOpacity}, transparent)`,
    "--panel-border": line,
    "--panel-radius": `${controls.cardRadiusPx}px`,
    "--sidebar-surface": `color-mix(in srgb, ${panel} ${Math.round(controls.menuOpacity * 100)}%, transparent)`,
    "--sidebar-blur": `${controls.menuBlurPx}px`,
    "--sidebar-shadow": controls.cardGlowPx > 0 ? `8px 0 ${Math.round(controls.cardGlowPx * 0.35)}px color-mix(in srgb, ${primary} 8%, transparent)` : "none",
    "--card-surface": `color-mix(in srgb, ${panel} ${materialOpacity}, transparent)`,
    "--card-material-image": cardMaterialImage,
    "--card-surface-raised": panel2,
    "--card-surface-muted": canvas,
    "--card-border": line,
    "--card-border-strong": primary,
    "--card-accent": secondary,
    "--card-shadow": `0 12px ${controls.cardGlowPx}px color-mix(in srgb, ${primary} 24%, transparent)`,
    "--card-radius": `${controls.cardRadiusPx}px`,
    "--card-opacity": material === "glass" ? "0.72" : material === "carbon" ? "0.96" : "0.88",
    "--card-blur": material === "glass" ? "18px" : "0px",
    "--accent-primary": primary,
    "--accent-secondary": secondary,
    "--accent-tertiary": tertiary,
    "--accent-soft": `color-mix(in srgb, ${primary} 16%, transparent)`,
    "--accent-contrast": "#090611",
    "--accent-glow": `color-mix(in srgb, ${primary} 30%, transparent)`,
    "--state-success": stateSuccess,
    "--state-warning": stateWarning,
    "--state-danger": stateDanger,
    "--state-info": stateInfo,
    "--text-primary": foreground,
    "--text-secondary": muted,
    "--text-muted": muted,
    "--frame-color": primary,
    "--frame-width": `${controls.borderWidthPx}px`,
    "--frame-tick-length": `${controls.frameTickLengthPx}px`,
    "--frame-opacity": "0.8",
    "--frame-style": frameStyle,
    "--control-radius": `${controls.buttonRadiusPx}px`,
    "--control-focus": primary,
    "--global-button-style": button,
    "--button-radius": `${controls.buttonRadiusPx}px`,
    "--button-glow": `${controls.buttonGlowPx}px`,
  };
}
