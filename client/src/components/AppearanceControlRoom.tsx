import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Check, Copy, Download, RotateCcw, Save, ShieldCheck, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_APPEARANCE,
  normalizeAppearanceDocument,
  publishGlobalAppearanceChange,
  readGlobalAppearanceFromServer,
  resolveGlobalAppearanceDataAttributes,
  saveGlobalAppearanceToServer,
  setGlobalAppearancePreview,
  type AppearanceDocument,
  type AppearanceGroup,
  type GlobalAppearanceData,
} from "@/lib/global-appearance";
import { APPEARANCE_GROUPS, resolveAppearanceTokens } from "../../../shared/appearance";

const GROUP_LABELS: Record<AppearanceGroup, string> = {
  dark_base: "Dark Base · โทนพื้นและแผง",
  accent_theme: "Accent Theme · ชุดสีประจำระบบ",
  background: "Background · ฉากหลัง",
  card_material: "Card Material · วัสดุการ์ด",
  frame: "Frame · กรอบและขอบ",
  state: "State · สีสถานะ",
  button_style: "Button Lab · รูปแบบปุ่ม",
};
type ControlGroup = "background" | "card" | "button" | "shell";
const CONTROL_LABELS: Array<{ key: keyof AppearanceDocument["controls"]; label: string; min: number; max: number; step: number; group: ControlGroup }> = [
  { key: "backgroundOpacity", label: "ความเข้มบรรยากาศ", min: 0, max: 1, step: 0.05, group: "background" },
  { key: "cardRadiusPx", label: "มุมโค้งการ์ด", min: 0, max: 48, step: 1, group: "card" },
  { key: "cardGlowPx", label: "เรืองแสงรอบการ์ด", min: 0, max: 80, step: 1, group: "card" },
  { key: "borderWidthPx", label: "ความหนาเส้นกรอบ", min: 0, max: 6, step: 1, group: "card" },
  { key: "frameTickLengthPx", label: "ความยาวติ่งมุม", min: 4, max: 48, step: 1, group: "card" },
  { key: "buttonRadiusPx", label: "ความโค้งปุ่ม", min: 0, max: 32, step: 1, group: "button" },
  { key: "buttonGlowPx", label: "แสงเรืองปุ่ม", min: 0, max: 60, step: 1, group: "button" },
  { key: "menuOpacity", label: "ความทึบแผงเมนู", min: 0.3, max: 1, step: 0.05, group: "shell" },
  { key: "menuBlurPx", label: "เบลอพื้นหลังเมนู", min: 0, max: 36, step: 1, group: "shell" },
];

function makePreviewData(data: GlobalAppearanceData, appearance: AppearanceDocument): GlobalAppearanceData {
  return { ...data, settings: { ...data.settings, appearance } };
}

function sceneStyle(tokens: Record<string, string>): CSSProperties {
  const overlay = tokens["--app-background-overlay"] ?? "rgba(0,0,0,0)";
  return {
    backgroundColor: tokens["--app-canvas"] ?? "#050814",
    backgroundImage: `linear-gradient(${overlay}, ${overlay}), ${tokens["--app-background-layers"] ?? "none"}`,
    backgroundSize: `auto, ${tokens["--app-background-size"] ?? "auto"}`,
    backgroundPosition: "center, center",
    backgroundRepeat: "no-repeat",
  };
}

function cardStyle(tokens: Record<string, string>): CSSProperties {
  return {
    backgroundColor: tokens["--card-surface"] ?? "#10151d",
    backgroundImage: tokens["--card-material-image"] ?? "none",
    borderColor: tokens["--card-border"] ?? tokens["--frame-color"] ?? "#42dff5",
    borderWidth: tokens["--frame-width"] ?? "1px",
    borderStyle: tokens["--frame-style"] ?? "solid",
    borderRadius: tokens["--card-radius"] ?? "12px",
    boxShadow: tokens["--card-shadow"] ?? "none",
    color: tokens["--text-primary"] ?? "#eff3f7",
    backdropFilter: `blur(${tokens["--card-blur"] ?? "0px"})`,
    "--frame-color": tokens["--frame-color"] ?? "#42dff5",
    "--frame-width": tokens["--frame-width"] ?? "1px",
    "--frame-tick-length": tokens["--frame-tick-length"] ?? "18px",
    "--card-material-image": tokens["--card-material-image"] ?? "none",
  } as CSSProperties;
}

function AppearanceOptionCard({
  data,
  draft,
  group,
  optionKey,
  selected,
  disabled,
  onSelect,
}: {
  data: GlobalAppearanceData;
  draft: AppearanceDocument;
  group: AppearanceGroup;
  optionKey: string;
  selected: boolean;
  disabled: boolean;
  onSelect: (key: string) => void;
}) {
  const option = data.options.find(item => item.group_key === group && item.option_key === optionKey);
  if (!option) return null;
  const candidate = { ...draft, layers: { ...draft.layers, [group]: optionKey } };
  const tokens = resolveAppearanceTokens(makePreviewData(data, candidate));
  const primary = tokens["--accent-primary"] ?? "#42dff5";
  const secondary = tokens["--accent-secondary"] ?? "#b38aff";
  const tertiary = tokens["--state-success"] ?? "#54e7a5";
  const background = sceneStyle(tokens);
  const sampleCard = cardStyle(tokens);
  const buttonVars = {
    "--button-radius": tokens["--button-radius"] ?? "8px",
    "--preview-button-primary": primary,
    "--preview-button-secondary": secondary,
    "--preview-button-text": tokens["--accent-contrast"] ?? "#090611",
    "--preview-button-glow": tokens["--button-glow"] ?? "12px",
  } as CSSProperties;
  const cardVars = {
    "--card-surface": tokens["--card-surface"] ?? "#10151d",
    "--card-material-image": tokens["--card-material-image"] ?? "none",
    "--card-radius": tokens["--card-radius"] ?? "12px",
    "--card-shadow": tokens["--card-shadow"] ?? "none",
    "--frame-color": tokens["--frame-color"] ?? primary,
    "--frame-width": tokens["--frame-width"] ?? "1px",
    "--frame-style": tokens["--frame-style"] ?? "solid",
    "--frame-tick-length": tokens["--frame-tick-length"] ?? "18px",
  } as CSSProperties;

  return <button
    type="button"
    aria-pressed={selected}
    disabled={disabled}
    onClick={() => onSelect(option.option_key)}
    data-appearance-card=""
    data-appearance-group={group}
    data-appearance-preview-frame={candidate.layers.frame}
    style={cardVars}
    className={`appearance-option-card group text-left ${group === "background" ? "appearance-option-card--scene" : ""} ${selected ? "is-selected" : ""}`}
  >
    <div className={`appearance-option-preview appearance-option-preview--${group}`} style={background}>
      {group === "background" ? <div className="appearance-scene-demo">
        <div className="appearance-scene-demo__rail" style={{ borderColor: `${primary}70`, backgroundColor: tokens["--dark-base-0"] }}>
          <span className="appearance-scene-demo__brand" style={{ background: `linear-gradient(135deg, ${primary}, ${secondary})` }}>BB</span>
          <i /><i /><i /><i />
        </div>
        <div className="appearance-scene-demo__window">
          <div className="appearance-scene-demo__topline" style={{ borderColor: `${primary}48` }}><span style={{ color: secondary }}>BB STORE · SYSTEM</span><b style={{ color: tertiary }}>● ACTIVE</b></div>
          <div className="appearance-scene-demo__tiles"><i style={{ background: `linear-gradient(120deg, ${primary}90, ${primary}16)` }} /><i style={{ background: `linear-gradient(120deg, ${secondary}90, ${secondary}16)` }} /><i style={{ background: `linear-gradient(120deg, ${tertiary}90, ${tertiary}16)` }} /></div>
          <div className="appearance-scene-demo__rows"><i /><i /><i /></div>
        </div>
      </div> : <div className={`appearance-token-demo appearance-token-demo--${group}`}>
        <div className="appearance-token-demo__caption"><span>BB STORE · APPEARANCE</span><b style={{ color: secondary }}>● ACTIVE</b></div>
        {group === "dark_base" ? <div className="appearance-token-demo__swatches">
          {[tokens["--dark-base-0"], tokens["--dark-base-1"], tokens["--dark-base-2"]].map((color, index) => <span key={index} style={{ background: color, borderColor: `${primary}45` }}><i>{["CANVAS", "PANEL", "RAISED"][index]}</i></span>)}
        </div> : null}
        {group === "accent_theme" ? <div className="appearance-token-demo__accent-row">{[primary, secondary, tertiary].map((color, index) => <span key={index} style={{ background: color }}>{["PRIMARY", "ACCENT", "SUCCESS"][index]}</span>)}</div> : null}
        {group === "card_material" ? <div className="appearance-token-demo__material-wrap" style={background}><div className="appearance-token-demo__material" style={sampleCard}><span style={{ color: secondary }}>SYSTEM CARD</span><i /><i /></div></div> : null}
        {group === "frame" ? <div className="appearance-token-demo__frame-row"><span style={sampleCard}><i /><i /><i /><i /></span><b style={{ color: primary }}>FRAME · {option.display_name.toUpperCase()}</b></div> : null}
        {group === "state" ? <div className="appearance-token-demo__state-row">{[[tokens["--state-success"], "SUCCESS"], [tokens["--state-warning"], "WARNING"], [tokens["--state-danger"], "DANGER"], [tokens["--state-info"], "INFO"]].map(([color, label]) => <span key={label}><i style={{ background: color, boxShadow: `0 0 10px ${color}` }} />{label}</span>)}</div> : null}
        {group === "button_style" ? <div className="appearance-token-demo__button-row"><span aria-hidden="true" data-appearance-button-style={option.option_key} className="appearance-preview-button" style={buttonVars}>บันทึก <span>→</span></span><small>HOVER · FOCUS · ACTIVE</small></div> : null}
      </div>}
    </div>
    <div className="appearance-option-copy">
      <span className="appearance-option-copy__main"><span className="appearance-option-name">{option.display_name}</span><span className="appearance-option-description">{option.description || option.option_key}</span></span>
      <span className={`appearance-option-state ${selected ? "is-selected" : ""}`}>{selected ? "กำลังใช้" : "เลือก"}</span>
    </div>
  </button>;
}

function appearanceCss(data: GlobalAppearanceData, appearance: AppearanceDocument) {
  const previewData = makePreviewData(data, appearance);
  const tokens = resolveAppearanceTokens(previewData);
  const declarations = Object.entries(tokens).map(([name, value]) => `  ${name}: ${value};`).join("\n");
  const attributes = Object.entries(resolveGlobalAppearanceDataAttributes(previewData)).map(([name, value]) => `${name}="${value}"`).join(" ");
  return `/* BB STORE · Central Appearance · ${data.settings.scope_key}\n * Runtime root attributes: ${attributes}\n * CSS declarations are allowlisted in the application stylesheet; SQL stores selected IDs and structured visual values only.\n */\n[data-visual-scope="desktop-app"] {\n${declarations}\n}\n`;
}

function appearanceJson(data: GlobalAppearanceData, appearance: AppearanceDocument) {
  const previewData = makePreviewData(data, appearance);
  return JSON.stringify({ version: 1, scopeKey: data.settings.scope_key, appearance: normalizeAppearanceDocument(appearance), dataAttributes: resolveGlobalAppearanceDataAttributes(previewData), tokens: resolveAppearanceTokens(previewData) }, null, 2);
}

export function AppearanceControlRoom() {
  const [data, setData] = useState<GlobalAppearanceData | null>(null);
  const [draft, setDraft] = useState<AppearanceDocument>(DEFAULT_APPEARANCE);
  const [notice, setNotice] = useState("กำลังอ่านค่ารูปลักษณ์จาก Server…");
  const [busy, setBusy] = useState(true);
  const [connected, setConnected] = useState(false);
  const loadSequence = useRef(0);

  const load = async () => {
    const request = ++loadSequence.current;
    setBusy(true);
    setNotice("กำลังอ่านค่ารูปลักษณ์จาก Server…");
    try {
      const next = await readGlobalAppearanceFromServer();
      if (request !== loadSequence.current) return;
      publishGlobalAppearanceChange(next);
      setData(next);
      setDraft(normalizeAppearanceDocument(next.settings.appearance));
      setConnected(true);
      setNotice(`อ่านค่ากลางแล้ว · ${next.settings.scope_key} · ${next.options.length} ตัวเลือก`);
    } catch (error) {
      if (request !== loadSequence.current) return;
      setConnected(false);
      setNotice(`อ่าน appearance ไม่สำเร็จ: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      if (request === loadSequence.current) setBusy(false);
    }
  };
  useEffect(() => {
    void load();
    return () => { loadSequence.current += 1; };
  }, []);

  const savedAppearance = data ? normalizeAppearanceDocument(data.settings.appearance) : DEFAULT_APPEARANCE;
  const isDirty = Boolean(data && JSON.stringify(normalizeAppearanceDocument(draft)) !== JSON.stringify(savedAppearance));

  useLayoutEffect(() => {
    setGlobalAppearancePreview(isDirty ? draft : null);
  }, [draft, isDirty]);
  useEffect(() => () => setGlobalAppearancePreview(null), []);

  const updateLayer = (group: AppearanceGroup, optionKey: string) => {
    setDraft(current => ({ ...current, layers: { ...current.layers, [group]: optionKey } }));
    setNotice("LIVE DRAFT · เปลี่ยนกับหน้าระบบ desktop ทันที · ยังไม่บันทึก");
  };
  const updateControl = (key: keyof AppearanceDocument["controls"], value: number) => {
    setDraft(current => ({ ...current, controls: { ...current.controls, [key]: value } }));
    setNotice("LIVE DRAFT · เปลี่ยนกับหน้าระบบ desktop ทันที · ยังไม่บันทึก");
  };
  const cancelDraft = () => {
    if (!data) return;
    const restored = normalizeAppearanceDocument(data.settings.appearance);
    setDraft(restored);
    setGlobalAppearancePreview(null);
    setNotice("ยกเลิก Draft แล้ว · คืนค่าที่บันทึกไว้ · ไม่มีการเขียนฐานข้อมูล");
  };
  const restoreDefaults = () => {
    setDraft(DEFAULT_APPEARANCE);
    setNotice("ตั้ง Draft เป็นค่าเริ่มต้นแล้ว · ยังไม่บันทึกจนกดปุ่มบันทึก");
  };
  const save = async () => {
    if (!data || busy) return;
    setBusy(true);
    setNotice("กำลังบันทึก appearance กลางผ่าน Server…");
    try {
      const normalized = normalizeAppearanceDocument(draft);
      const result = await saveGlobalAppearanceToServer(normalized);
      const savedAppearance = normalizeAppearanceDocument(result.appearance ?? normalized);
      const savedData: GlobalAppearanceData = { ...data, settings: { ...data.settings, appearance: savedAppearance, updated_at: new Date().toISOString() } };
      publishGlobalAppearanceChange(savedData);
      setData(savedData);
      setDraft(savedAppearance);
      setConnected(true);
      setGlobalAppearancePreview(null);
      setNotice("บันทึกค่ากลางแล้ว · ใช้กับทุกหน้า desktop · Mobile Inbox คงเดิม");
    } catch (error) {
      setNotice(`บันทึกไม่สำเร็จ: ${error instanceof Error ? error.message : String(error)}`);
    } finally { setBusy(false); }
  };

  const renderChoices = (group: AppearanceGroup) => {
    const options = data?.options.filter(option => option.group_key === group) ?? [];
    if (!options.length) return <p className="appearance-empty-options">{data ? "ยังไม่มีตัวเลือกของชั้นนี้ใน appearance catalog" : "กำลังอ่านตัวเลือกจาก Server…"}</p>;
    return <div className={`appearance-choice-grid appearance-choice-grid--${group}`}>{options.map(option => <AppearanceOptionCard key={`${group}-${option.option_key}`} data={data!} draft={draft} group={group} optionKey={option.option_key} selected={draft.layers[group] === option.option_key} disabled={busy || !data} onSelect={key => updateLayer(group, key)} />)}</div>;
  };

  const renderControl = (control: typeof CONTROL_LABELS[number]) => {
    const isOpacity = control.key === "backgroundOpacity" || control.key === "menuOpacity";
    const value = draft.controls[control.key];
    const format = (number: number) => isOpacity ? `${Math.round(number * 100)}%` : `${number} px`;
    return <label key={control.key} data-appearance-card="" className={`appearance-range-control appearance-setting-card appearance-setting-card--${control.group}`}>
      <span><b>{control.label}</b><strong>{format(value)}</strong></span>
      <input type="range" min={control.min} max={control.max} step={control.step} value={value} onChange={event => updateControl(control.key, Number(event.target.value))} disabled={busy || !data} />
      <small><i>{format(control.min)}</i><i>{format(control.max)}</i></small>
    </label>;
  };

  const options = data?.options ?? [];
  const backgroundCount = options.filter(option => option.group_key === "background").length;
  const selectedName = (group: AppearanceGroup) => options.find(option => option.group_key === group && option.option_key === draft.layers[group])?.display_name ?? draft.layers[group];
  const exportTokens = data ? resolveAppearanceTokens(makePreviewData(data, draft)) : {};
  const exportCss = data ? appearanceCss(data, draft) : "";
  const exportJson = data ? appearanceJson(data, draft) : "";

  const copyExport = async (value: string, label: string) => {
    if (!value) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(value);
      setNotice(`คัดลอก ${label} แล้ว`);
    } catch {
      setNotice(`คัดลอก ${label} ไม่สำเร็จ · ใช้ปุ่มดาวน์โหลดแทนได้`);
    }
  };
  const downloadExport = (value: string, filename: string, mime: string) => {
    if (!value) return;
    const url = URL.createObjectURL(new Blob([value], { type: `${mime};charset=utf-8` }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setNotice(`ดาวน์โหลด ${filename} แล้ว`);
  };

  return <section className="appearance-control-room" data-appearance-room="control-room">
    <header className="appearance-control-header">
      <div className="appearance-control-brandbar">
        <div className="appearance-control-brand"><span className="appearance-control-brand__mark">BB</span><span><b>BB STORE</b><small>APPEARANCE CONTROL</small></span></div>
        <div className="appearance-control-header__right"><span className={`appearance-server-status ${connected ? "is-connected" : ""}`}><ShieldCheck className="h-3.5 w-3.5" />{connected ? "SERVER CONNECTED" : "CHECK SERVER"}</span><span className={`appearance-draft-status ${isDirty ? "is-dirty" : ""}`}><i />{isDirty ? "LIVE DRAFT · NOT SAVED" : "SAVED PROFILE"}</span></div>
      </div>
      <nav className="appearance-scene-selector" aria-label="เลือกบรรยากาศพื้นหลัง">
        {(data?.options.filter(option => option.group_key === "background") ?? []).map(option => {
          const candidate = { ...draft, layers: { ...draft.layers, background: option.option_key } };
          const tokens = data ? resolveAppearanceTokens(makePreviewData(data, candidate)) : {};
          return <button key={option.option_key} type="button" aria-pressed={draft.layers.background === option.option_key} disabled={busy || !data} className={`appearance-scene-chip ${draft.layers.background === option.option_key ? "is-selected" : ""}`} onClick={() => updateLayer("background", option.option_key)}>
            <span style={sceneStyle(tokens)} />{option.display_name}
          </button>;
        })}
        {!backgroundCount ? <span className="appearance-scene-empty">กำลังอ่านตัวเลือกฉาก…</span> : null}
      </nav>
      <div className="appearance-control-titlebar"><div><p className="appearance-kicker">CENTRAL VISUAL PROFILE · ONE SOURCE OF TRUTH</p><h2>Appearance Control Room <span>/ 6 ชั้น + Button Lab</span></h2><p>ปรับแต่ละชั้นแยกจากกัน · Draft แสดงผลทันทีบน desktop · บันทึกเมื่อกดยืนยัน</p></div><span className="appearance-selected-scene">BACKGROUND · {selectedName("background")}</span></div>
    </header>

    <div className="appearance-control-content">
      <section className="appearance-layer-section">
        <div className="appearance-section-heading"><div><p>01 / DARK BASE</p><h3>{GROUP_LABELS.dark_base}</h3><span>โครงสร้างมืดกลางทั้งเว็บ — พื้น, surface, panel และเส้นแบ่ง</span></div><span className="appearance-current-value">{selectedName("dark_base")}</span></div>
        {renderChoices("dark_base")}
      </section>

      <section className="appearance-layer-section">
        <div className="appearance-section-heading"><div><p>02 / ACCENT THEME</p><h3>{GROUP_LABELS.accent_theme}</h3><span>สี identity และเส้นเน้น — แยกจากพื้นหลังอวกาศ</span></div><span className="appearance-current-value">{selectedName("accent_theme")}</span></div>
        {renderChoices("accent_theme")}
      </section>

      <section className="appearance-layer-section appearance-layer-section--background">
        <div className="appearance-section-heading"><div><p>03 / BACKGROUND</p><h3>{GROUP_LABELS.background}</h3><span>บรรยากาศด้านหลัง เปลี่ยนได้โดยไม่เปลี่ยน Accent Theme</span></div><span className="appearance-layer-count">{backgroundCount} SCENES</span></div>
        {renderChoices("background")}
        <div className="appearance-controls-grid appearance-controls-grid--background">{CONTROL_LABELS.filter(control => control.group === "background").map(renderControl)}</div>
      </section>

      <section className="appearance-layer-section appearance-layer-section--cards">
        <div className="appearance-section-heading"><div><p>04–05 / CARD MATERIAL + FRAME</p><h3>วัสดุการ์ดและโครงสร้างกรอบ</h3><span>ปรับวัสดุและกรอบแยกจาก Dark Base, Accent Theme และ Background</span></div></div>
        <div className="appearance-layer-grid">
          <div className="appearance-layer-section"><div className="appearance-section-heading"><div><p>04 / CARD MATERIAL</p><h3>{GROUP_LABELS.card_material}</h3></div><span className="appearance-current-value">{selectedName("card_material")}</span></div>{renderChoices("card_material")}</div>
          <div className="appearance-layer-section"><div className="appearance-section-heading"><div><p>05 / FRAME</p><h3>{GROUP_LABELS.frame}</h3></div><span className="appearance-current-value">{selectedName("frame")}</span></div>{renderChoices("frame")}</div>
        </div>
        <div className="appearance-controls-grid appearance-controls-grid--card">{CONTROL_LABELS.filter(control => control.group === "card").map(renderControl)}</div>
      </section>

      <section className="appearance-layer-section">
        <div className="appearance-section-heading"><div><p>06 / STATE</p><h3>{GROUP_LABELS.state}</h3><span>สีความหมายของสถานะระบบ ไม่ปะปนกับสี accent</span></div><span className="appearance-current-value">{selectedName("state")}</span></div>
        {renderChoices("state")}
      </section>

      <section className="appearance-layer-section appearance-button-lab">
        <div className="appearance-section-heading"><div><p>07 / BUTTON LAB</p><h3>{GROUP_LABELS.button_style}</h3><span>รูปทรงและเอฟเฟกต์ปุ่มเป็นชุดควบคุมแยกต่างหาก ไม่ผูกกับ Accent หรือ State</span></div><SlidersHorizontal className="h-4 w-4 text-fuchsia-200/70" /></div>
        {renderChoices("button_style")}
        <div className="appearance-button-controls">
          <div className="appearance-controls-grid appearance-controls-grid--button">{CONTROL_LABELS.filter(control => control.group === "button").map(renderControl)}</div>
          <div data-appearance-card="" className="appearance-button-preview">
            <div className="appearance-token-demo__caption"><span>BUTTON PREVIEW · DISPLAY ONLY</span><b style={{ color: exportTokens["--accent-secondary"] }}>NO ACTION</b></div>
            <div className="appearance-button-samples">
              <button type="button" disabled aria-hidden="true" className="appearance-preview-button" data-appearance-button-style={draft.layers.button_style} style={{ "--button-radius": exportTokens["--button-radius"] ?? "8px", "--preview-button-primary": exportTokens["--accent-primary"] ?? "#ff4b4b", "--preview-button-secondary": exportTokens["--accent-secondary"] ?? "#ff9c54", "--preview-button-text": exportTokens["--accent-contrast"] ?? "#090611", "--preview-button-glow": exportTokens["--button-glow"] ?? "12px" } as CSSProperties}>ยืนยัน</button>
              <button type="button" disabled aria-hidden="true" className="appearance-preview-button" data-appearance-button-style={draft.layers.button_style} style={{ "--button-radius": exportTokens["--button-radius"] ?? "8px", "--preview-button-primary": exportTokens["--accent-primary"] ?? "#ff4b4b", "--preview-button-secondary": exportTokens["--accent-secondary"] ?? "#ff9c54", "--preview-button-text": exportTokens["--accent-contrast"] ?? "#090611", "--preview-button-glow": exportTokens["--button-glow"] ?? "12px" } as CSSProperties}>ตัวเลือก</button>
              <button type="button" disabled aria-hidden="true" className="appearance-preview-button appearance-preview-button--icon" data-appearance-button-style={draft.layers.button_style} style={{ "--button-radius": exportTokens["--button-radius"] ?? "8px", "--preview-button-primary": exportTokens["--accent-primary"] ?? "#ff4b4b", "--preview-button-secondary": exportTokens["--accent-secondary"] ?? "#ff9c54", "--preview-button-text": exportTokens["--accent-contrast"] ?? "#090611", "--preview-button-glow": exportTokens["--button-glow"] ?? "12px" } as CSSProperties}>✦</button>
            </div>
            <p>ตัวอย่างรูปลักษณ์เท่านั้น · ไม่เรียก action และไม่บันทึกข้อมูล</p>
          </div>
        </div>
      </section>

      <section className="appearance-layer-section appearance-shell-controls">
        <div className="appearance-section-heading"><div><p>08 / APP SHELL</p><h3>แผงเมนูและ Sidebar</h3><span>ตัวควบคุมเพิ่มเติมของเว็บจริง — แยกเป็นการ์ดและไม่กระทบ Mobile Inbox</span></div></div>
        <div className="appearance-controls-grid appearance-controls-grid--shell">{CONTROL_LABELS.filter(control => control.group === "shell").map(renderControl)}</div>
      </section>

      <section className="appearance-export-card" data-appearance-card="">
        <div className="appearance-export-head"><div><p className="appearance-kicker">EXPORT · CURRENT DRAFT</p><h3>ส่งออกหน้าตา — ธีม + กรอบ + ปุ่ม</h3><p>ส่งออกเฉพาะ appearance tokens ไม่มีข้อมูลออเดอร์หรือข้อมูลลูกค้า</p></div><span className="appearance-current-value">{selectedName("background")}</span></div>
        <div className="appearance-export-actions">
          <Button type="button" variant="outline" onClick={() => void copyExport(exportCss, "CSS")} disabled={!data}><Copy className="mr-1.5 h-3.5 w-3.5" />คัดลอก CSS</Button>
          <Button type="button" variant="outline" onClick={() => downloadExport(exportCss, "bb-store-appearance.css", "text/css")} disabled={!data}><Download className="mr-1.5 h-3.5 w-3.5" />ดาวน์โหลด .css</Button>
          <Button type="button" variant="outline" onClick={() => void copyExport(exportJson, "JSON")} disabled={!data}><Copy className="mr-1.5 h-3.5 w-3.5" />คัดลอก JSON</Button>
          <Button type="button" variant="outline" onClick={() => downloadExport(exportJson, "bb-store-appearance.json", "application/json")} disabled={!data}><Download className="mr-1.5 h-3.5 w-3.5" />ดาวน์โหลด .json</Button>
        </div>
        <pre className="appearance-export-code" aria-label="ตัวอย่าง CSS appearance"><code>{exportCss || "กำลังโหลด tokens…"}</code></pre>
      </section>

      <div className="appearance-saved-info"><p><span>ค่าที่บันทึกอยู่ใน Server:</span> {data ? APPEARANCE_GROUPS.map(group => <span key={group}>{group.replaceAll("_", " ")} · {selectedName(group)} · </span>) : "ยังไม่โหลด"}</p>{data?.settings.updated_at ? <p>แก้ล่าสุด: {new Date(data.settings.updated_at).toLocaleString("th-TH")}</p> : null}</div>
      <div className="appearance-save-dock">
        <p role="status" className="appearance-notice">{notice}</p>
        <div className="appearance-save-actions"><Button type="button" onClick={() => void save()} disabled={busy || !data || !isDirty} className="appearance-save-primary"><Save className="mr-1.5 h-4 w-4" />{busy ? "กำลังดำเนินการ…" : "บันทึกค่ากลาง"}</Button><Button type="button" variant="outline" onClick={cancelDraft} disabled={busy || !data || !isDirty} className="appearance-save-cancel"><X className="mr-1.5 h-4 w-4" />ยกเลิก Draft</Button><Button type="button" variant="outline" onClick={restoreDefaults} disabled={busy || !data} className="appearance-save-reset"><RotateCcw className="mr-1.5 h-4 w-4" />ตั้ง Draft เริ่มต้น</Button><Button type="button" variant="outline" onClick={() => void load()} disabled={busy || isDirty} className="appearance-save-reload"><Check className="mr-1.5 h-4 w-4" />อ่านใหม่</Button></div>
      </div>
      <p className="appearance-mobile-boundary"><Sparkles className="inline h-3 w-3" /> Mobile Inbox ใช้ runtime เดิม · appearance เปลี่ยนเฉพาะ visual layer · business data ไม่ถูกแก้</p>
    </div>
  </section>;
}
