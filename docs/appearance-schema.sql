-- BB STORE · Central Appearance Schema (new Supabase project)
-- Target project: https://ukinvhhorxmeeksnwrdh.supabase.co
-- Safe/additive: creates only public.appearance_options and public.appearance_settings.
-- The website reads/writes these tables through its Server using a service-role key.
-- Do not put a service-role key in browser code or grant anon/authenticated access.
-- Re-runnable: existing option edits and the active settings row are preserved.

begin;

create table if not exists public.appearance_options (
  group_key text not null check (group_key in (
    'dark_base', 'accent_theme', 'background', 'card_material',
    'frame', 'state', 'button_style'
  )),
  option_key text not null check (option_key ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$'),
  display_name text not null,
  description text not null default '',
  sort_order integer not null default 0,
  is_enabled boolean not null default true,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (group_key, option_key)
);

comment on table public.appearance_options is
  'BB STORE visual option catalog only; contains no orders, customers, chats, parcels, or private vault records.';
comment on column public.appearance_options.payload is
  'Structured visual values and allowlisted layer/effect IDs. The website never evaluates scripts or arbitrary CSS from this JSON.';

create index if not exists appearance_options_enabled_order_idx
  on public.appearance_options (group_key, sort_order, option_key)
  where is_enabled = true;

create table if not exists public.appearance_settings (
  scope_key text primary key check (scope_key = 'bb-store'),
  source_preset_key text not null default 'bb-store-central-default',
  schema_version integer not null default 1 check (schema_version > 0),
  appearance jsonb not null default '{"layers":{"dark_base":"void","accent_theme":"ember-mint","background":"horizon","card_material":"gradient","frame":"ticks","state":"signal","button_style":"gradient"},"controls":{"cardRadiusPx":12,"cardGlowPx":26,"borderWidthPx":1,"frameTickLengthPx":18,"backgroundOpacity":1,"buttonRadiusPx":8,"buttonGlowPx":12}}'::jsonb
    check (jsonb_typeof(appearance) = 'object')
    check (appearance ? 'layers' and appearance ? 'controls'),
  updated_at timestamptz not null default now()
);

comment on table public.appearance_settings is
  'One shared BB STORE appearance document. All desktop business areas use this global setting; no per-room overrides.';
comment on column public.appearance_settings.appearance is
  'JSONB document: layers selects appearance_options keys and controls stores bounded visual values.';

insert into public.appearance_options
  (group_key, option_key, display_name, description, sort_order, payload)
values
  ('dark_base', 'void', 'Black Void', 'ดำสนิท · คอนทราสต์คมชัด', 10,
    '{"background":"#020306","panel":"#080b10","panel2":"#0e131b","text":"#eff3f7","muted":"#8993a1","line":"#202832"}'::jsonb),
  ('dark_base', 'graphite', 'Deep Graphite', 'ชาร์โคล · มิติเรียบสงบ', 20,
    '{"background":"#090b0f","panel":"#11151b","panel2":"#181e27","text":"#edf0f4","muted":"#9aa2ad","line":"#29313b"}'::jsonb),
  ('dark_base', 'midnight', 'Midnight Navy', 'น้ำเงินดำ · โหมดปฏิบัติการ', 30,
    '{"background":"#040914","panel":"#0b1220","panel2":"#111b2c","text":"#e8eef9","muted":"#91a0b8","line":"#1e2d43"}'::jsonb),

  ('accent_theme', 'ember-mint', 'Ember / Mint', 'เอกลักษณ์ BB STORE · แดงและเขียวมินต์', 10,
    '{"primary":"#ff4b4b","secondary":"#ff9c54","tertiary":"#28d7a3"}'::jsonb),
  ('accent_theme', 'violet-cyan', 'Violet / Cyan', 'สัญญาณไซเบอร์ · ตัดกันชัด', 20,
    '{"primary":"#a66cff","secondary":"#ff4aa8","tertiary":"#20dfff"}'::jsonb),
  ('accent_theme', 'ice-gold', 'Ice / Gold', 'เครื่องมือโทนเย็น · แต้มทองอุ่น', 30,
    '{"primary":"#72dfff","secondary":"#ffd166","tertiary":"#a9e9ff"}'::jsonb),
  ('accent_theme', 'crimson-steel', 'Crimson / Steel', 'แดงแทคติคอล · เหล็กสีอ่อน', 40,
    '{"primary":"#fa4055","secondary":"#b9d6ff","tertiary":"#ffab6e"}'::jsonb),

  ('background', 'horizon', 'Event Horizon', 'แสงขอบฟ้า', 10,
    '{"base":"#04050a","layers":["radial-gradient(circle at 88% 8%, #ffb066 0 9%, #ff3b3b 11%, transparent 22%)","radial-gradient(circle at 80% 0%, rgba(255,168,92,.35), transparent 45%)"],"legacy_id":"horizon","motion_key":"pulse"}'::jsonb),
  ('background', 'deep-void', 'Deep Void', 'อวกาศดำลึกกับแสงขอบบาง ๆ', 20,
    '{"base":"#020306","layers":["radial-gradient(circle at 52% 48%, rgba(35,49,77,.26), transparent 52%)","radial-gradient(circle at 0% 100%, rgba(68,94,134,.12), transparent 42%)"],"legacy_id":"void","motion_key":"drift"}'::jsonb),
  ('background', 'nebula', 'Nebula Drift', 'เนบิวลาม่วงและชมพู', 30,
    '{"base":"#07030f","layers":["radial-gradient(circle at 20% 80%, rgba(255,61,154,.42), transparent 55%)","radial-gradient(circle at 85% 10%, rgba(122,59,255,.45), transparent 55%)"],"legacy_id":"nebula","motion_key":"drift"}'::jsonb),
  ('background', 'comet-trail', 'Comet Trail', 'ทางแสงดาวหางพาดผ่านความมืด', 40,
    '{"base":"#03050b","layers":["radial-gradient(ellipse at 82% 16%, rgba(111,219,255,.3), transparent 24%)","linear-gradient(145deg, transparent 44%, rgba(129,217,255,.14) 45%, transparent 46%)","radial-gradient(ellipse at 78% 13%, rgba(242,250,255,.38), transparent 4%)"],"legacy_id":"comet","motion_key":"sweep"}'::jsonb),
  ('background', 'star-cluster', 'Star Cluster', 'กลุ่มดาวแสงเล็กกระจาย', 50,
    '{"base":"#03040a","layers":["radial-gradient(circle at 16% 22%, rgba(182,222,255,.32) 0 1px, transparent 2px)","radial-gradient(circle at 72% 63%, rgba(220,190,255,.26) 0 1px, transparent 2px)","radial-gradient(circle at 48% 88%, rgba(255,255,255,.22) 0 1px, transparent 2px)"],"legacy_id":"cluster","motion_key":"drift"}'::jsonb),
  ('background', 'neon-rain', 'Neon Rain', 'เส้นฝนแนวตั้งสีไซเบอร์', 60,
    '{"base":"#04040b","layers":["repeating-linear-gradient(110deg, transparent 0 31px, rgba(67,229,255,.12) 32px, transparent 33px 58px)","radial-gradient(circle at 86% 20%, rgba(229,57,187,.18), transparent 35%)"],"legacy_id":"neon","motion_key":"rain"}'::jsonb),
  ('background', 'orbital-rings', 'Orbital Rings', 'วงโคจรโปร่งบาง', 70,
    '{"base":"#03050b","layers":["radial-gradient(ellipse at 48% 54%, transparent 30%, rgba(78,198,255,.28) 31%, transparent 32%, transparent 43%, rgba(196,101,255,.2) 44%, transparent 45%)","radial-gradient(circle at 48% 54%, rgba(44,83,142,.2), transparent 26%)"],"legacy_id":"orbit","motion_key":"orbit"}'::jsonb),
  ('background', 'solar-corona', 'Solar Corona', 'แสงสุริยะเรืองรอบศูนย์กลาง', 80,
    '{"base":"#090504","layers":["radial-gradient(circle at 72% 32%, rgba(255,191,84,.3), rgba(255,105,45,.12) 12%, transparent 35%)","radial-gradient(circle at 72% 32%, transparent 18%, rgba(255,146,54,.12) 19%, transparent 22%)"],"legacy_id":"solar","motion_key":"pulse"}'::jsonb),
  ('background', 'hyperspace-warp', 'Hyperspace Warp', 'เส้นพุ่งออกจากจุดรวมสายตา', 90,
    '{"base":"#03040a","layers":["repeating-conic-gradient(from 8deg at 50% 52%, rgba(89,203,255,.12) 0deg, transparent 2deg, transparent 12deg, rgba(159,102,255,.1) 14deg, transparent 16deg)","radial-gradient(circle at 50% 52%, rgba(48,80,137,.22), transparent 48%)"],"legacy_id":"warp","motion_key":"spin"}'::jsonb),
  ('background', 'grid', 'Signal Grid', 'กริดสัญญาณละเอียด', 100,
    '{"base":"#06000e","layers":["linear-gradient(rgba(0,229,255,.12) 1px, transparent 1px)","linear-gradient(90deg, rgba(255,46,136,.12) 1px, transparent 1px)"],"legacy_id":"grid","motion_key":"pan"}'::jsonb),
  ('background', 'quiet', 'Quiet Space', 'พื้นหลังเรียบลดสิ่งรบกวน', 110,
    '{"base":"#050608","layers":["radial-gradient(circle at 80% 0%, rgba(148,163,184,.12), transparent 30%)"],"legacy_id":"quiet","motion_key":"none"}'::jsonb),

  ('card_material', 'gradient', 'Gradient', 'พื้นผิวไล่ระดับแบบนุ่ม', 10,
    '{"implementation":"gradient"}'::jsonb),
  ('card_material', 'glass', 'Glass', 'โปร่งใสและเบลอคล้ายแก้ว', 20,
    '{"implementation":"glass"}'::jsonb),
  ('card_material', 'carbon', 'Carbon', 'พื้นผิวทึบแน่น', 30,
    '{"implementation":"carbon"}'::jsonb),

  ('frame', 'ticks', 'Corner Ticks', 'ขีดมุมแบบ instrument', 10,
    '{"implementation":"ticks"}'::jsonb),
  ('frame', 'double', 'Double Line', 'เส้นขอบคู่', 20,
    '{"implementation":"double"}'::jsonb),
  ('frame', 'rails', 'Dual Rails', 'รางเส้นคู่ซ้ายและขวา', 30,
    '{"implementation":"rails"}'::jsonb),
  ('frame', 'bracket', 'Brackets', 'วงเล็บมุม', 40,
    '{"implementation":"bracket"}'::jsonb),

  ('state', 'signal', 'Signal', 'สีสถานะมาตรฐาน', 10,
    '{"success":"#34d399","warning":"#ffd166","danger":"#ff5d68","info":"#60a5fa"}'::jsonb),
  ('state', 'cool', 'Cool', 'มิ้นต์ · ทอง · คอรัล · น้ำเงิน', 20,
    '{"success":"#56e0b5","warning":"#ffc857","danger":"#ff7a86","info":"#69a8ff"}'::jsonb),
  ('state', 'arcade', 'Arcade', 'เขียว · ส้ม · ชมพู · ม่วง', 30,
    '{"success":"#5cff9d","warning":"#ffad42","danger":"#ff4ca0","info":"#ae7aff"}'::jsonb),

  ('button_style', 'gradient', 'Gradient', 'ปุ่มไล่สี', 10,
    '{"implementation":"gradient"}'::jsonb),
  ('button_style', 'outline', 'Neon Outline', 'ปุ่มเส้นเน้นสี', 20,
    '{"implementation":"outline"}'::jsonb),
  ('button_style', 'glass', 'Glass', 'ปุ่มโปร่งแสง', 30,
    '{"implementation":"glass"}'::jsonb),
  ('button_style', 'cut', 'Cut Corner', 'ปุ่มตัดมุม', 40,
    '{"implementation":"cut"}'::jsonb)
on conflict (group_key, option_key) do nothing;

-- Backfill only the allowlisted legacy/effect metadata on existing background options.
-- Existing visual payloads and any already-customized metadata remain unchanged.
update public.appearance_options as current_option
set payload = current_option.payload || jsonb_strip_nulls(jsonb_build_object(
  'legacy_id', case when current_option.payload ? 'legacy_id' then null else mapping.legacy_id end,
  'motion_key', case when current_option.payload ? 'motion_key' then null else mapping.motion_key end
))
from (values
  ('horizon', 'horizon', 'pulse'),
  ('deep-void', 'void', 'drift'),
  ('nebula', 'nebula', 'drift'),
  ('comet-trail', 'comet', 'sweep'),
  ('star-cluster', 'cluster', 'drift'),
  ('neon-rain', 'neon', 'rain'),
  ('orbital-rings', 'orbit', 'orbit'),
  ('solar-corona', 'solar', 'pulse'),
  ('hyperspace-warp', 'warp', 'spin'),
  ('grid', 'grid', 'pan'),
  ('quiet', 'quiet', 'none')
) as mapping(option_key, legacy_id, motion_key)
where current_option.group_key = 'background'
  and current_option.option_key = mapping.option_key
  and (not (current_option.payload ? 'legacy_id') or not (current_option.payload ? 'motion_key'));

insert into public.appearance_settings
  (scope_key, source_preset_key, schema_version, appearance)
values
  ('bb-store', 'bb-store-central-default', 1,
    '{"layers":{"dark_base":"void","accent_theme":"ember-mint","background":"horizon","card_material":"gradient","frame":"ticks","state":"signal","button_style":"gradient"},"controls":{"cardRadiusPx":12,"cardGlowPx":26,"borderWidthPx":1,"frameTickLengthPx":18,"backgroundOpacity":1,"buttonRadiusPx":8,"buttonGlowPx":12}}'::jsonb)
on conflict (scope_key) do nothing;

-- Server-only access: the application backend uses APPEARANCE_SUPABASE_SERVICE_ROLE_KEY.
-- No anon/authenticated grants or policies are created; RLS therefore denies browser access.
alter table public.appearance_options enable row level security;
alter table public.appearance_settings enable row level security;
revoke all on public.appearance_options from anon, authenticated;
revoke all on public.appearance_settings from anon, authenticated;
grant all on public.appearance_options to service_role;
grant all on public.appearance_settings to service_role;

commit;

-- Quick check in Supabase SQL Editor:
-- select group_key, option_key, display_name, payload from public.appearance_options where is_enabled order by group_key, sort_order;
-- select scope_key, appearance from public.appearance_settings where scope_key = 'bb-store';
