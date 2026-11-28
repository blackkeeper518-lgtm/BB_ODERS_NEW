import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Check, Monitor, RotateCcw, Save, ShieldCheck, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_APPEARANCE,
  GLOBAL_APPEARANCE_EVENT,
  normalizeAppearanceDocument,
  readGlobalAppearanceFromServer,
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
const LAYER_GROUPS = APPEARANCE_GROUPS.filter(group => group !== "button_style");
const CONTROL_LABELS: Array<{ key: keyof AppearanceDocument["controls"]; label: string; min: number; max: number; step: number }> = [
  { key: "cardRadiusPx", label: "ความโค้งการ์ด", min: 0, max: 48, step: 1 },
  { key: "cardGlowPx", label: "เงา / Glow การ์ด", min: 0, max: 80, step: 1 },
  { key: "borderWidthPx", label: "ความหนาเส้นขอบ", min: 0, max: 6, step: 1 },
  { key: "frameTickLengthPx", label: "ความยาวขีดมุมกรอบ", min: 4, max: 48, step: 1 },
  { key: "backgroundOpacity", label: "ความเข้มฉากหลัง", min: 0, max: 1, step: 0.05 },
  { key: "buttonRadiusPx", label: "ความโค้งปุ่ม", min: 0, max: 32, step: 1 },
  { key: "buttonGlowPx", label: "Glow ปุ่ม", min: 0, max: 60, step: 1 },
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

  return <button
    type="button"
    aria-pressed={selected}
    disabled={disabled}
    onClick={() => onSelect(option.option_key)}
    className={`appearance-option-card group text-left ${group === "background" ? "appearance-option-card--scene" : ""} ${selected ? "is-selected" : ""}`}
  >
    <div data-appearance-preview-frame={candidate.layers.frame} className={`appearance-option-preview appearance-option-preview--${group}`} style={background}>
      {group === "background" ? <div className="appearance-scene-demo">
        <div className="appearance-scene-demo__rail" style={{ borderColor: `${primary}70`, backgroundColor: tokens["--dark-base-0"] }}>
          <span className="appearance-scene-demo__brand" style={{ background: `linear-gradient(135deg, ${primary}, ${secondary})` }}>BB</span>
          <i /><i /><i /><i />
        </div>
        <div className="appearance-scene-demo__window">
          <div className="appearance-scene-demo__topline" style={{ borderColor: `${primary}48` }}><span style={{ color: secondary }}>ORDER CONTROL</span><b style={{ color: tertiary }}>● LIVE</b></div>
          <div className="appearance-scene-demo__tiles"><i style={{ background: `linear-gradient(120deg, ${primary}90, ${primary}16)` }} /><i style={{ background: `linear-gradient(120deg, ${secondary}90, ${secondary}16)` }} /><i style={{ background: `linear-gradient(120deg, ${tertiary}90, ${tertiary}16)` }} /></div>
          <div className="appearance-scene-demo__rows"><i /><i /><i /></div>
        </div>
      </div> : <div className={`appearance-token-demo appearance-token-demo--${group}`}>
        <div className="appearance-token-demo__caption"><span>BB STORE · LIVE SAMPLE</span><b style={{ color: secondary }}>● ACTIVE</b></div>
        {group === "dark_base" ? <div className="appearance-token-demo__swatches">
          {[tokens["--dark-base-0"], tokens["--dark-base-1"], tokens["--dark-base-2"]].map((color, index) => <span key={index} style={{ background: color, borderColor: `${primary}45` }}><i>{["CANVAS", "PANEL", "RAISED"][index]}</i></span>)}
        </div> : null}
        {group === "accent_theme" ? <div className="appearance-token-demo__accent-row">{[primary, secondary, tertiary].map((color, index) => <span key={color} style={{ background: color }}>{["PRIMARY", "ACCENT", "SUCCESS"][index]}</span>)}</div> : null}
        {group === "card_material" ? <div className="appearance-token-demo__material-wrap" style={background}><div className="appearance-token-demo__material" style={sampleCard}><span style={{ color: secondary }}>SYSTEM CARD</span><i /><i /></div></div> : null}
        {group === "frame" ? <div className="appearance-token-demo__frame-row"><span data-appearance-preview-frame={candidate.layers.frame} style={{ ...sampleCard, borderColor: primary }}><i /><i /><i /><i /></span><b style={{ color: primary }}>FRAME · {option.display_name.toUpperCase()}</b></div> : null}
        {group === "state" ? <div className="appearance-token-demo__state-row">{[[tokens["--state-success"], "SUCCESS"], [tokens["--state-warning"], "WARNING"], [tokens["--state-danger"], "DANGER"], [tokens["--state-info"], "INFO"]].map(([color, label]) => <span key={label}><i style={{ background: color, boxShadow: `0 0 10px ${color}` }} />{label}</span>)}</div> : null}
        {group === "button_style" ? <div className="appearance-token-demo__button-row"><span aria-hidden="true" data-appearance-button-style={option.option_key} className="appearance-preview-button" style={buttonVars}>ยืนยันรายการ <span>→</span></span><small>HOVER · FOCUS · ACTIVE</small></div> : null}
      </div>}
    </div>
    <div className="appearance-option-copy">
      <span className="appearance-option-copy__main"><span className="appearance-option-name">{option.display_name}</span><span className="appearance-option-description">{option.description || option.option_key}</span></span>
      <span className={`appearance-option-state ${selected ? "is-selected" : ""}`}>{selected ? "กำลังใช้" : "เลือก"}</span>
    </div>
  </button>;
}

function DesktopSystemPreview({ tokens, draft }: { tokens: Record<string, string>; draft: AppearanceDocument }) {
  const primary = tokens["--accent-primary"] ?? "#ff4b4b";
  const secondary = tokens["--accent-secondary"] ?? "#ff9c54";
  const success = tokens["--state-success"] ?? "#28d7a3";
  const warning = tokens["--state-warning"] ?? "#ffd166";
  const danger = tokens["--state-danger"] ?? "#ff4b4b";
  const panel = cardStyle(tokens);
  const buttonStyle = {
    "--button-radius": tokens["--button-radius"] ?? "8px",
    "--preview-button-primary": primary,
    "--preview-button-secondary": secondary,
    "--preview-button-text": tokens["--accent-contrast"] ?? "#090611",
    "--preview-button-glow": tokens["--button-glow"] ?? "12px",
    borderRadius: tokens["--button-radius"] ?? "8px",
  } as CSSProperties;
  const sidebarStyle = { backgroundColor: tokens["--dark-base-0"], borderColor: `${primary}45`, color: tokens["--text-secondary"] } as CSSProperties;
  const utilityStyle = { backgroundColor: tokens["--panel-surface"], borderColor: tokens["--panel-border"], color: tokens["--text-secondary"] } as CSSProperties;
  const chip = (color: string): CSSProperties => ({ color, borderColor: `${color}55`, backgroundColor: `${color}15` });

  return <section className="appearance-live-preview" style={sceneStyle(tokens)} aria-label="ตัวอย่างหน้าระบบ desktop แบบสด">
    <div className="appearance-live-topbar" style={utilityStyle}>
      <div className="appearance-live-brand"><span style={{ background: `linear-gradient(135deg, ${primary}, ${secondary})` }}>BB</span><b>BB STORE</b><small>ORDER ENGINE · CORE</small></div>
      <div className="appearance-live-topbar__right"><span>ศ. 28 พ.ย. 2026 · 22:59</span><i /><span style={{ color: success }}>● LIVE · 60 วิ</span><button type="button" tabIndex={-1} data-appearance-button-style={draft.layers.button_style} className="appearance-preview-button" style={buttonStyle}>บันทึกคำสั่ง</button></div>
    </div>
    <div className="appearance-live-workspace">
      <aside className="appearance-live-sidebar" style={sidebarStyle}>
        <span className="appearance-live-sidebar__label">WORKSPACE</span>
        {["ภาพรวม", "จัดการออเดอร์", "แชทลูกค้า", "ติดตามพัสดุ", "สรุปรายงาน"].map((label, index) => <div key={label} className={index === 1 ? "is-active" : ""} style={index === 1 ? { color: secondary, background: `${primary}18`, boxShadow: `inset 2px 0 ${primary}` } : undefined}><i style={{ background: index === 1 ? primary : `${secondary}80` }} />{label}{index === 1 ? <b>12</b> : null}</div>)}
        <div className="appearance-live-sidebar__account" style={{ borderColor: `${primary}30` }}><span style={{ background: `${primary}22`, color: secondary }}>ST</span><div><b>BB STORE</b><small>MAIN CONNECTED</small></div></div>
      </aside>
      <main className="appearance-live-main">
        <div className="appearance-live-heading"><div><span style={{ color: secondary }}>OPERATIONS / ORDER CONTROL</span><h3>จัดการออเดอร์</h3><p>สถานะงานล่าสุด · ภาพตัวอย่าง appearance draft แสดงกับหน้า desktop จริง</p></div><button type="button" tabIndex={-1} data-appearance-button-style={draft.layers.button_style} className="appearance-preview-button" style={buttonStyle}>＋ สร้างรายการ</button></div>
        <div className="appearance-live-metrics">
          {[["รอจัดการ", "128", primary], ["กำลังแพ็ก", "36", secondary], ["จัดส่งแล้ว", "842", success], ["ต้องตรวจสอบ", "07", warning]].map(([label, value, color]) => <article key={label} data-appearance-preview-frame={draft.layers.frame} style={{ ...panel, borderColor: `${color}65` }}><span style={{ color }}>{label}</span><b>{value}</b><small>อัปเดตเมื่อครู่นี้</small></article>)}
        </div>
        <div className="appearance-live-content-grid">
          <section className="appearance-live-order-panel" data-appearance-preview-frame={draft.layers.frame} style={panel}>
            <div className="appearance-live-panel-heading"><div><b>รายการออเดอร์ล่าสุด</b><small>ORDERS · MAIN</small></div><span style={chip(primary)}>ดูทั้งหมด →</span></div>
            {["BB-26001 · คุณกานต์", "BB-26002 · คุณนลิน", "BB-26003 · คุณพิม"].map((row, index) => <div className="appearance-live-order-row" key={row} style={{ borderColor: `${primary}22` }}><span className="appearance-live-order-dot" style={{ background: [primary, secondary, success][index] }} /><div><b>{row}</b><small>ช่องทางเว็บ · วันนี้ 22:{58 - index}</small></div><span className="appearance-live-order-status" style={chip([primary, secondary, success][index])}>{["รอยืนยัน", "กำลังแพ็ก", "ชำระแล้ว"][index]}</span></div>)}
          </section>
          <section className="appearance-live-chat-panel" data-appearance-preview-frame={draft.layers.frame} style={panel}>
            <div className="appearance-live-panel-heading"><div><b>แชทลูกค้า</b><small>CHAT · PAGE INBOX</small></div><span className="appearance-live-chat-live" style={{ color: success }}>● ONLINE</span></div>
            <div className="appearance-live-chat-messages"><p style={{ background: tokens["--dark-base-2"], color: tokens["--text-primary"] }}>ขอเช็กสถานะออเดอร์ค่ะ</p><p style={{ background: `linear-gradient(135deg, ${primary}, ${secondary})`, color: tokens["--accent-contrast"] }}>ได้เลยครับ กำลังตรวจสอบให้นะครับ</p></div>
            <div className="appearance-live-chat-compose" style={{ borderColor: `${primary}55` }}><span>พิมพ์ข้อความตอบกลับ…</span><button type="button" tabIndex={-1} data-appearance-button-style={draft.layers.button_style} className="appearance-preview-button" style={buttonStyle}>ส่ง</button></div>
          </section>
        </div>
      </main>
    </div>
  </section>;
}

export function AppearanceControlRoom() {
  const [data, setData] = useState<GlobalAppearanceData | null>(null);
  const [draft, setDraft] = useState<AppearanceDocument>(DEFAULT_APPEARANCE);
  const [notice, setNotice] = useState("กำลังอ่านค่ารูปลักษณ์จาก Server…");
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(false);

  const load = async () => {
    try {
      const next = await readGlobalAppearanceFromServer();
      setData(next);
      setDraft(normalizeAppearanceDocument(next.settings.appearance));
      setConnected(true);
      setNotice(`อ่านค่ากลางแล้ว · ${next.settings.scope_key} · ${next.options.length} ตัวเลือก`);
    } catch (error) {
      setConnected(false);
      setNotice(`อ่าน appearance ไม่สำเร็จ: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  useEffect(() => { void load(); }, []);

  const previewData = useMemo(() => data ? makePreviewData(data, draft) : null, [data, draft]);
  const previewTokens = useMemo(() => previewData ? resolveAppearanceTokens(previewData) : {}, [previewData]);
  const savedAppearance = data ? normalizeAppearanceDocument(data.settings.appearance) : DEFAULT_APPEARANCE;
  const isDirty = Boolean(data && JSON.stringify(normalizeAppearanceDocument(draft)) !== JSON.stringify(savedAppearance));

  useEffect(() => {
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
    if (!data) return;
    setBusy(true);
    setNotice("กำลังบันทึก appearance กลางผ่าน Server…");
    try {
      const normalized = normalizeAppearanceDocument(draft);
      await saveGlobalAppearanceToServer(normalized);
      const refreshed = await readGlobalAppearanceFromServer();
      setData(refreshed);
      setDraft(normalizeAppearanceDocument(refreshed.settings.appearance));
      setConnected(true);
      setGlobalAppearancePreview(null);
      setNotice("บันทึกค่ากลางแล้ว · ใช้กับทุกหน้า desktop · Mobile Inbox คงเดิม");
      window.dispatchEvent(new CustomEvent(GLOBAL_APPEARANCE_EVENT));
    } catch (error) {
      setNotice(`บันทึกไม่สำเร็จ: ${error instanceof Error ? error.message : String(error)}`);
    } finally { setBusy(false); }
  };

  const renderChoices = (group: AppearanceGroup) => {
    const options = data?.options.filter(option => option.group_key === group) ?? [];
    if (!options.length) return <p className="appearance-empty-options">ยังไม่มีตัวเลือกของชั้นนี้ใน appearance catalog</p>;
    return <div className={`appearance-choice-grid appearance-choice-grid--${group}`}>{options.map(option => <AppearanceOptionCard key={`${group}-${option.option_key}`} data={data!} draft={draft} group={group} optionKey={option.option_key} selected={draft.layers[group] === option.option_key} disabled={busy} onSelect={key => updateLayer(group, key)} />)}</div>;
  };

  const backgroundOptions = data?.options.filter(option => option.group_key === "background") ?? [];

  return <section className="appearance-control-room">
    <header className="appearance-control-header">
      <div className="appearance-control-brandbar">
        <div className="appearance-control-brand"><span className="appearance-control-brand__mark">BB</span><span><b>BB STORE</b><small>APPEARANCE CONTROL</small></span></div>
        <div className="appearance-control-header__right"><span className={`appearance-server-status ${connected ? "is-connected" : ""}`}><ShieldCheck className="h-3.5 w-3.5" />{connected ? "SERVER CONNECTED" : "CHECK SERVER"}</span><span className={`appearance-draft-status ${isDirty ? "is-dirty" : ""}`}><i />{isDirty ? "LIVE DRAFT · NOT SAVED" : "SAVED PROFILE"}</span></div>
      </div>
      <nav className="appearance-scene-selector" aria-label="เลือกฉากพื้นหลัง">
        {backgroundOptions.map(option => {
          const candidate = { ...draft, layers: { ...draft.layers, background: option.option_key } };
          const tokens = data ? resolveAppearanceTokens(makePreviewData(data, candidate)) : {};
          return <button key={option.option_key} type="button" aria-pressed={draft.layers.background === option.option_key} disabled={busy} className={`appearance-scene-chip ${draft.layers.background === option.option_key ? "is-selected" : ""}`} onClick={() => updateLayer("background", option.option_key)}>
            <span style={sceneStyle(tokens)} />{option.display_name}
          </button>;
        })}
        {!backgroundOptions.length ? <span className="appearance-scene-empty">กำลังอ่านตัวเลือกฉาก…</span> : null}
      </nav>
      <div className="appearance-control-titlebar"><div><p className="appearance-kicker">CENTRAL VISUAL PROFILE · ONE SOURCE OF TRUTH</p><h2>Appearance Control Room <span>/ 6 ชั้น + Button Lab</span></h2><p>เลือกฉากด้านบน แล้วปรับพื้น สี วัสดุ กรอบ และปุ่ม · ทุกการเปลี่ยนเป็น Draft ชั่วคราวก่อนบันทึก</p></div><span className="appearance-selected-scene">BACKGROUND · {data?.options.find(item => item.group_key === "background" && item.option_key === draft.layers.background)?.display_name ?? draft.layers.background}</span></div>
    </header>

    <div className="appearance-control-content">
      <div className="appearance-live-headingbar"><div><Monitor className="h-4 w-4" /><span>LIVE DESKTOP PREVIEW</span><small>ORDER · CHAT · PARCEL · VAULT</small></div><span className={isDirty ? "is-previewing" : ""}>{isDirty ? "กำลังพรีวิว Draft กับ runtime จริง" : "กำลังแสดงค่าที่บันทึกไว้"}</span></div>
      <DesktopSystemPreview tokens={previewTokens} draft={draft} />
      <p className="appearance-live-caption"><Sparkles className="h-3.5 w-3.5" /> พรีวิวนี้สะท้อน token ชุดเดียวกับ desktop runtime — Draft จะเห็นผลทันทีทั่วหน้า desktop ในแท็บนี้ และจะไม่เปลี่ยนค่าถาวรจนกด “บันทึกค่ากลาง”</p>

      <section className="appearance-layer-section appearance-layer-section--background">
        <div className="appearance-section-heading"><div><p>03 / BACKGROUND</p><h3>{GROUP_LABELS.background}</h3><span>ฉากเปลี่ยนได้โดยไม่กระทบชุดสี Accent Theme</span></div><span className="appearance-layer-count">{backgroundOptions.length} SCENES</span></div>
        {renderChoices("background")}
      </section>

      <div className="appearance-layer-grid">
        {LAYER_GROUPS.filter(group => group !== "background").map(group => {
          const layerNumber = String(LAYER_GROUPS.indexOf(group) + 1).padStart(2, "0");
          return <section key={group} className={`appearance-layer-section appearance-layer-section--${group}`}>
            <div className="appearance-section-heading"><div><p>{layerNumber} / {group.replaceAll("_", " ").toUpperCase()}</p><h3>{GROUP_LABELS[group]}</h3></div><span className="appearance-current-value">{data?.options.find(option => option.group_key === group && option.option_key === draft.layers[group])?.display_name ?? draft.layers[group]}</span></div>
            {renderChoices(group)}
          </section>;
        })}
      </div>

      <section className="appearance-layer-section appearance-button-lab">
        <div className="appearance-section-heading"><div><p>LAB 07 / INTERACTION</p><h3>{GROUP_LABELS.button_style}</h3><span>ลองพื้นผิวจริงของปุ่ม ก่อนใช้กับปุ่มระบบทั้งหมด</span></div><SlidersHorizontal className="h-4 w-4 text-fuchsia-200/70" /></div>
        {renderChoices("button_style")}
      </section>

      <section className="appearance-controls-panel">
        <div className="appearance-section-heading"><div><p>FINE TUNING</p><h3>ปรับรายละเอียด</h3><span>ควบคุมสัดส่วนและแสงของชุด Appearance กลาง</span></div><span className="appearance-layer-count">{Object.keys(draft.controls).length} CONTROLS</span></div>
        <div className="appearance-controls-grid">
          {CONTROL_LABELS.map(control => <label key={control.key} className="appearance-range-control"><span><b>{control.label}</b><strong>{draft.controls[control.key]}{control.key === "backgroundOpacity" ? "" : " px"}</strong></span><input type="range" min={control.min} max={control.max} step={control.step} value={draft.controls[control.key]} onChange={event => updateControl(control.key, Number(event.target.value))} disabled={busy} /><small><i>{control.min}</i><i>{control.max}{control.key === "backgroundOpacity" ? "" : " px"}</i></small></label>)}
        </div>
      </section>

      <div className="appearance-saved-info"><p><span>ค่าที่บันทึกอยู่ใน Server:</span> {data ? APPEARANCE_GROUPS.map(group => <span key={group}>{group.replaceAll("_", " ")} · {data.options.find(option => option.group_key === group && option.option_key === savedAppearance.layers[group])?.display_name ?? savedAppearance.layers[group]} · </span>) : "ยังไม่โหลด"}</p>{data?.settings.updated_at ? <p>แก้ล่าสุด: {new Date(data.settings.updated_at).toLocaleString("th-TH")}</p> : null}</div>
      <div className="appearance-save-dock">
        <p role="status" className="appearance-notice">{notice}</p>
        <div className="appearance-save-actions"><Button type="button" onClick={() => void save()} disabled={busy || !data || !isDirty} className="appearance-save-primary"><Save className="mr-1.5 h-4 w-4" />{busy ? "กำลังบันทึก…" : "บันทึกค่ากลาง"}</Button><Button type="button" variant="outline" onClick={cancelDraft} disabled={busy || !data || !isDirty} className="appearance-save-cancel"><X className="mr-1.5 h-4 w-4" />ยกเลิก Draft</Button><Button type="button" variant="outline" onClick={restoreDefaults} disabled={busy || !data} className="appearance-save-reset"><RotateCcw className="mr-1.5 h-4 w-4" />ตั้ง Draft เริ่มต้น</Button><Button type="button" variant="outline" onClick={() => void load()} disabled={busy} className="appearance-save-reload"><Check className="mr-1.5 h-4 w-4" />อ่านใหม่</Button></div>
      </div>
      <p className="appearance-mobile-boundary">Mobile Inbox ไม่รับ Draft และคง runtime เดิม · โซนข้อมูลธุรกิจ 4 ส่วนไม่ถูกแก้ไข</p>
    </div>
  </section>;
}
