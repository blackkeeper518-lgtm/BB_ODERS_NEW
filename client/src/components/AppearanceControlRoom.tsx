import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Check, RotateCcw, Save, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_APPEARANCE,
  GLOBAL_APPEARANCE_EVENT,
  normalizeAppearanceDocument,
  readGlobalAppearanceFromServer,
  saveGlobalAppearanceToServer,
  type AppearanceDocument,
  type AppearanceGroup,
  type GlobalAppearanceData,
} from "@/lib/global-appearance";
import { APPEARANCE_GROUPS, resolveAppearanceTokens } from "../../../shared/appearance";

const GROUP_LABELS: Record<AppearanceGroup, string> = {
  dark_base: "Dark Base · พื้นและ panel",
  accent_theme: "Accent Theme · สีเน้น",
  background: "Background · ลายพื้นหลัง",
  card_material: "Card Material · วัสดุการ์ด",
  frame: "Frame · ขอบและกรอบ",
  state: "State · สีสถานะ",
  button_style: "Button Lab · รูปแบบปุ่ม",
};
const LAYER_GROUPS = APPEARANCE_GROUPS.filter(group => group !== "button_style");
const CONTROL_LABELS: Array<{ key: keyof AppearanceDocument["controls"]; label: string; min: number; max: number; step: number }> = [
  { key: "cardRadiusPx", label: "ความโค้งการ์ด", min: 0, max: 48, step: 1 },
  { key: "cardGlowPx", label: "เงา/Glow การ์ด", min: 0, max: 80, step: 1 },
  { key: "borderWidthPx", label: "ความหนาเส้นขอบ", min: 0, max: 6, step: 1 },
  { key: "frameTickLengthPx", label: "ความยาวขีดมุมกรอบ", min: 4, max: 48, step: 1 },
  { key: "backgroundOpacity", label: "ความเข้มพื้นหลัง", min: 0, max: 1, step: 0.05 },
  { key: "buttonRadiusPx", label: "ความโค้งปุ่ม", min: 0, max: 32, step: 1 },
  { key: "buttonGlowPx", label: "Glow ปุ่ม", min: 0, max: 60, step: 1 },
];

function SelectedOption({ data, group }: { data: GlobalAppearanceData; group: AppearanceGroup }) {
  const key = data.settings.appearance.layers[group];
  return <>{data.options.find(option => option.group_key === group && option.option_key === key)?.display_name ?? key}</>;
}

function AppearanceOptionCard({
  data,
  draft,
  group,
  optionKey,
  selected,
  onSelect,
}: {
  data: GlobalAppearanceData;
  draft: AppearanceDocument;
  group: AppearanceGroup;
  optionKey: string;
  selected: boolean;
  onSelect: (key: string) => void;
}) {
  const option = data.options.find(item => item.group_key === group && item.option_key === optionKey);
  if (!option) return null;
  const candidate: AppearanceDocument = { ...draft, layers: { ...draft.layers, [group]: optionKey } };
  const tokens = resolveAppearanceTokens({ ...data, settings: { ...data.settings, appearance: candidate } });
  const accent = tokens["--accent-primary"] ?? "#42dff5";
  const accentSecondary = tokens["--accent-secondary"] ?? "#b38aff";
  const cardStyle = {
    "--frame-color": tokens["--frame-color"] ?? accent,
    "--frame-width": tokens["--frame-width"] ?? "1px",
    "--frame-tick-length": tokens["--frame-tick-length"] ?? "16px",
    "--card-material-image": tokens["--card-material-image"] ?? "none",
    "--button-radius": tokens["--button-radius"] ?? "8px",
    "--button-glow": tokens["--button-glow"] ?? "10px",
    "--preview-button-primary": accent,
    "--preview-button-secondary": accentSecondary,
    "--preview-button-text": tokens["--accent-contrast"] ?? "#071018",
    backgroundColor: tokens["--app-canvas"] ?? "#080d16",
    backgroundImage: `linear-gradient(${tokens["--app-background-overlay"] ?? "rgba(0,0,0,0)"}, ${tokens["--app-background-overlay"] ?? "rgba(0,0,0,0)"}), ${tokens["--app-background-layers"] ?? "none"}`,
    backgroundSize: `auto, ${tokens["--app-background-size"] ?? "auto"}`,
    borderColor: tokens["--frame-color"] ?? accent,
    borderWidth: tokens["--frame-width"] ?? "1px",
    borderStyle: tokens["--frame-style"] ?? "solid",
    borderRadius: tokens["--card-radius"] ?? "12px",
    boxShadow: tokens["--card-shadow"] ?? "none",
    color: tokens["--text-primary"] ?? "#eff3f7",
  } as CSSProperties;
  const buttonStyle = { borderRadius: tokens["--button-radius"] ?? "8px" } as CSSProperties;

  return <button
    type="button"
    aria-pressed={selected}
    onClick={() => onSelect(option.option_key)}
    className={`appearance-option-card group text-left ${selected ? "is-selected" : ""}`}
  >
    <div className="appearance-option-preview" data-appearance-preview-frame={candidate.layers.frame} style={cardStyle}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[8px] font-semibold tracking-[.16em]" style={{ color: accentSecondary }}>BB STORE · LIVE SAMPLE</span>
        {group === "button_style" ? <span data-appearance-button-style={option.option_key} className="appearance-preview-button px-2 py-1 text-[8px] font-bold" style={buttonStyle}>ยืนยัน</span> : <span className="h-2 w-2 rounded-full" style={{ background: accent, boxShadow: `0 0 10px ${accent}` }} />}
      </div>
      <div className="mt-3 rounded-md border p-2" style={{ background: tokens["--card-surface"] ?? "#101a28", borderColor: tokens["--card-border"] ?? accent, borderRadius: tokens["--card-radius"] ?? "10px" }}>
        <div className="mb-2 h-1.5 w-2/5 rounded-full" style={{ background: accent }} />
        <div className="space-y-1"><div className="h-1 w-full rounded-full bg-white/20" /><div className="h-1 w-3/5 rounded-full bg-white/10" /></div>
      </div>
      <div className="mt-2 flex gap-1.5"><span className="h-1.5 flex-1 rounded-full" style={{ background: accent }} /><span className="h-1.5 flex-1 rounded-full" style={{ background: accentSecondary }} /><span className="h-1.5 flex-1 rounded-full" style={{ background: tokens["--state-success"] ?? "#5ee6a8" }} /></div>
    </div>
    <div className="flex min-w-0 items-start justify-between gap-2 p-3">
      <span className="min-w-0"><span className="block truncate text-xs font-semibold text-white">{option.display_name}</span><span className="mt-1 block line-clamp-2 text-[10px] leading-4 text-white/50">{option.description || option.option_key}</span></span>
      <span className={`shrink-0 rounded-md border px-1.5 py-1 font-mono text-[8px] tracking-wide ${selected ? "border-cyan-200/60 bg-cyan-300/15 text-cyan-100" : "border-white/10 text-white/35"}`}>{selected ? "DRAFT" : "SELECT"}</span>
    </div>
  </button>;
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

  const previewData = useMemo<GlobalAppearanceData | null>(() => data ? {
    ...data,
    settings: { ...data.settings, appearance: draft },
  } : null, [data, draft]);
  const previewTokens = useMemo(() => previewData ? resolveAppearanceTokens(previewData) : {}, [previewData]);
  const tickLength = previewTokens["--frame-tick-length"] ?? "18px";
  const tickWidth = previewTokens["--frame-width"] ?? "1px";
  const tickBackgroundSize = [
    `${tickLength} ${tickWidth}`, `${tickWidth} ${tickLength}`, `${tickLength} ${tickWidth}`, `${tickWidth} ${tickLength}`,
    `${tickLength} ${tickWidth}`, `${tickWidth} ${tickLength}`, `${tickLength} ${tickWidth}`, `${tickWidth} ${tickLength}`,
  ].join(", ");
  const tickBackgroundPosition = "left top, left top, right top, right top, left bottom, left bottom, right bottom, right bottom";
  const tickBackground = Array.from({ length: 8 }, () => "linear-gradient(var(--frame-color), var(--frame-color))").join(", ");
  const previewFrameVariables = {
    "--frame-color": previewTokens["--frame-color"] ?? "#ff4b4b",
    "--frame-width": previewTokens["--frame-width"] ?? "1px",
    "--frame-tick-length": previewTokens["--frame-tick-length"] ?? "18px",
    "--card-material-image": previewTokens["--card-material-image"] ?? "none",
    "--button-radius": previewTokens["--button-radius"] ?? "8px",
  } as CSSProperties;
  const updateLayer = (group: AppearanceGroup, optionKey: string) => {
    setDraft(current => ({ ...current, layers: { ...current.layers, [group]: optionKey } }));
    setNotice("มี Draft ใหม่ · Preview เปลี่ยนทันที · กดบันทึกเพื่อใช้กับทุกหน้า desktop");
  };
  const updateControl = (key: keyof AppearanceDocument["controls"], value: number) => {
    setDraft(current => ({ ...current, controls: { ...current.controls, [key]: value } }));
    setNotice("มี Draft ใหม่ · Preview เปลี่ยนทันที · กดบันทึกเพื่อใช้กับทุกหน้า desktop");
  };
  const save = async (appearance = draft, reset = false) => {
    setBusy(true);
    setNotice("กำลังบันทึก appearance กลางผ่าน Server…");
    try {
      const normalized = normalizeAppearanceDocument(appearance);
      await saveGlobalAppearanceToServer(normalized);
      const refreshed = await readGlobalAppearanceFromServer();
      setData(refreshed);
      setDraft(normalizeAppearanceDocument(refreshed.settings.appearance));
      setConnected(true);
      setNotice(reset ? "คืนค่ากลางเป็นค่าเริ่มต้นแล้ว · ใช้กับ desktop ทุกโซน" : "บันทึกค่ากลางแล้ว · ใช้กับ desktop ทุกโซน");
      window.dispatchEvent(new CustomEvent(GLOBAL_APPEARANCE_EVENT));
    } catch (error) {
      setNotice(`บันทึกไม่สำเร็จ: ${error instanceof Error ? error.message : String(error)}`);
    } finally { setBusy(false); }
  };
  const restoreDefaults = () => { setDraft(DEFAULT_APPEARANCE); void save(DEFAULT_APPEARANCE, true); };

  const renderChoices = (group: AppearanceGroup) => {
    const options = data?.options.filter(option => option.group_key === group) ?? [];
    if (!options.length) return <p className="rounded-xl border border-dashed border-white/15 p-4 text-xs text-white/45">ยังไม่มีตัวเลือกของชั้นนี้ใน appearance catalog</p>;
    return <div className="appearance-choice-grid">{options.map(option => <AppearanceOptionCard key={`${group}-${option.option_key}`} data={data!} draft={draft} group={group} optionKey={option.option_key} selected={draft.layers[group] === option.option_key} onSelect={key => updateLayer(group, key)} />)}</div>;
  };

  return <section className="appearance-control-room overflow-hidden rounded-[28px] border border-cyan-300/20 bg-[#07101c]/90 shadow-[0_0_45px_rgba(34,211,238,.08)]">
    <header className="border-b border-cyan-300/15 bg-[#07101c]/95 p-5 backdrop-blur">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.28em] text-cyan-300/80">CENTRAL APPEARANCE · SEPARATE SERVER PROJECT</p>
          <h2 className="mt-1 text-xl font-semibold text-white">ศูนย์ควบคุมหน้าตาระบบ · ค่ากลางชุดเดียว</h2>
          <p className="mt-2 max-w-3xl text-xs leading-5 text-cyan-100/60">เลือก 6 ชั้นด้วยการ์ดพรีวิว แล้วปรับปุ่มใน Button Lab · ทุกหน้า desktop ใช้ JSONB กลางจาก <code>appearance_settings</code> และตัวเลือกจาก <code>appearance_options</code> · Mobile Inbox และข้อมูลธุรกิจ 4 โซนคงเดิม</p>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] ${connected ? "border-emerald-300/25 bg-emerald-300/[.06] text-emerald-200" : "border-amber-300/25 bg-amber-300/[.06] text-amber-100"}`}><ShieldCheck className="h-3.5 w-3.5" />{connected ? "SERVER · CONNECTED" : "SERVER · CHECK REQUIRED"}</span>
      </div>
    </header>
    <div className="grid gap-5 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(300px,420px)] lg:p-5">
      <div className="min-w-0 space-y-5">
        {LAYER_GROUPS.map((group, index) => <section key={group} className="appearance-layer-section">
          <div className="mb-3 flex items-end justify-between gap-3"><div><p className="font-mono text-[9px] tracking-[.18em] text-cyan-200/50">LAYER 0{index + 1}</p><h3 className="mt-1 text-sm font-semibold text-white">{GROUP_LABELS[group]}</h3></div><span className="text-[9px] text-white/35">เลือกการ์ดเพื่อดู Preview</span></div>
          {renderChoices(group)}
        </section>)}
        <section className="appearance-layer-section appearance-button-lab">
          <div className="mb-3 flex items-end justify-between gap-3"><div><p className="font-mono text-[9px] tracking-[.18em] text-fuchsia-200/55">LAB 07</p><h3 className="mt-1 text-sm font-semibold text-white">Button Lab · รูปทรงและผิวปุ่ม</h3></div><span className="text-[9px] text-white/35">พรีวิวปุ่มแต่ละแบบ</span></div>
          {renderChoices("button_style")}
        </section>
        <div className="grid gap-3 rounded-2xl border border-white/10 bg-black/20 p-4 sm:grid-cols-2">
          {CONTROL_LABELS.map(control => <label key={control.key} className="grid gap-1.5 text-[11px] text-cyan-100/70"><span className="flex justify-between gap-2"><span>{control.label}</span><strong className="font-mono text-cyan-100">{draft.controls[control.key]}{control.key === "backgroundOpacity" ? "" : " px"}</strong></span><input type="range" min={control.min} max={control.max} step={control.step} value={draft.controls[control.key]} onChange={event => updateControl(control.key, Number(event.target.value))} disabled={busy} className="accent-cyan-300" /></label>)}
        </div>
        <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-[11px] text-white/55">
          <p><span className="text-cyan-200">Global ที่กำลังใช้:</span> {data ? APPEARANCE_GROUPS.map(group => <span key={group}>{group.replaceAll("_", " ")} · <SelectedOption data={data} group={group} /> · </span>) : "ยังไม่โหลด"}</p>
          {data?.settings.updated_at ? <p className="mt-1">แก้ล่าสุดจากฐานข้อมูล: {new Date(data.settings.updated_at).toLocaleString("th-TH")}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => void save()} disabled={busy || !data} className="bg-emerald-400 text-[#04120d] hover:bg-emerald-300"><Save className="mr-1.5 h-4 w-4" />{busy ? "กำลังบันทึก…" : "บันทึกค่ากลาง"}</Button>
          <Button type="button" variant="outline" onClick={restoreDefaults} disabled={busy || !data} className="border-amber-300/25 text-amber-100"><RotateCcw className="mr-1.5 h-4 w-4" />คืนค่าเริ่มต้น</Button>
          <Button type="button" variant="outline" onClick={() => void load()} disabled={busy} className="border-cyan-300/30 text-cyan-100"><Check className="mr-1.5 h-4 w-4" />อ่านใหม่</Button>
        </div>
        <p role="status" className="min-h-5 text-xs text-cyan-100/70">{notice}</p>
      </div>
      <div className="min-w-0 self-start rounded-2xl border border-cyan-300/20 p-4 lg:sticky lg:top-4" style={{ backgroundColor: previewTokens["--app-canvas"] ?? "#060913", backgroundImage: `linear-gradient(${previewTokens["--app-background-overlay"] ?? "rgba(2, 3, 6, 0)"}, ${previewTokens["--app-background-overlay"] ?? "rgba(2, 3, 6, 0)"}), ${previewTokens["--app-background-layers"] ?? "none"}`, backgroundSize: `auto, ${previewTokens["--app-background-size"] ?? "auto"}` }}>
        <div className="mb-3 flex items-center justify-between text-[9px] uppercase tracking-[.2em] text-cyan-100/65"><span>GLOBAL PREVIEW</span><span className="text-emerald-300">ALL DESKTOP AREAS</span></div>
        <div data-appearance-preview-frame={draft.layers.frame} className="min-h-[250px] rounded-xl border p-4" style={{ ...previewFrameVariables, backgroundColor: previewTokens["--card-surface"] ?? "#11151b", backgroundImage: draft.layers.frame === "ticks" ? `${tickBackground}, ${previewTokens["--card-material-image"] ?? "none"}` : previewTokens["--card-material-image"] ?? "none", backgroundSize: tickBackgroundSize, backgroundPosition: tickBackgroundPosition, backgroundRepeat: "no-repeat", borderColor: previewTokens["--frame-color"] ?? "#ff4b4b", borderWidth: previewTokens["--frame-width"] ?? "1px", borderStyle: previewTokens["--frame-style"] ?? "solid", borderRadius: previewTokens["--card-radius"] ?? "12px", boxShadow: previewTokens["--card-shadow"] ?? "none", color: previewTokens["--text-primary"] ?? "#eff3f7" }}>
          <p className="font-mono text-[9px] tracking-[.2em]" style={{ color: previewTokens["--accent-secondary"] ?? "#ff9c54" }}>BB STORE · CENTRAL VISUAL PROFILE</p>
          <h3 className="mt-3 text-lg font-semibold">ตัวอย่างการ์ดระบบ</h3>
          <p className="mt-1 text-xs opacity-65">Order/Main · Chat · Tracking/Parcel · Private Vault ใช้ค่ารูปลักษณ์เดียวกัน</p>
          <div className="mt-8 flex flex-wrap gap-2"><span className="rounded-lg border px-3 py-2 text-[10px]" style={{ borderColor: previewTokens["--frame-color"] ?? "#ff4b4b", color: previewTokens["--accent-secondary"] ?? "#ff9c54" }}>FRAME / BORDER</span><button type="button" data-appearance-button-style={draft.layers.button_style} className="appearance-preview-button rounded-lg px-3 py-2 text-[10px] font-semibold" style={{ ...previewFrameVariables, borderRadius: previewTokens["--control-radius"] ?? "8px", "--preview-button-glow": previewTokens["--button-glow"] ?? "12px", "--preview-button-primary": previewTokens["--accent-primary"] ?? "#ff4b4b", "--preview-button-secondary": previewTokens["--accent-secondary"] ?? "#ff9c54", "--preview-button-text": previewTokens["--accent-contrast"] ?? "#090611" } as CSSProperties}>ปุ่มหลัก · {draft.layers.button_style}</button></div>
        </div>
      </div>
    </div>
  </section>;
}
