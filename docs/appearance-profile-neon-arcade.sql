-- BB STORE · Neon Arcade shared appearance profile
-- Run docs/appearance-schema.sql first so the appearance catalog/settings tables and options exist.
-- This intentionally activates the profile for the shared desktop appearance.
-- Writes only public.appearance_options and public.appearance_settings; it does not touch orders or customer data.

begin;

do $$
declare
  missing_options text;
begin
  select string_agg(required.group_key || ':' || required.option_key, ', ' order by required.group_key, required.option_key)
    into missing_options
  from (values
    ('dark_base', 'graphite'),
    ('accent_theme', 'ice-gold'),
    ('background', 'neon-rain'),
    ('card_material', 'gradient'),
    ('frame', 'rails'),
    ('state', 'arcade'),
    ('button_style', 'outline')
  ) as required(group_key, option_key)
  left join public.appearance_options as existing_option
    on existing_option.group_key = required.group_key
   and existing_option.option_key = required.option_key
   and existing_option.is_enabled = true
  where existing_option.option_key is null;

  if missing_options is not null then
    raise exception 'Missing enabled appearance options: %. Run docs/appearance-schema.sql first.', missing_options;
  end if;
end
$$;

-- Keep the user's Arcade semantic colors in the existing allowlisted state option.
update public.appearance_options
set payload = payload || jsonb_build_object(
      'success', '#5cff9d',
      'warning', '#ffad42',
      'danger', '#ff4ca0',
      'info', '#ae7aff'
    ),
    updated_at = now()
where group_key = 'state'
  and option_key = 'arcade';

-- The profile's legacy selector ID is `neon`; the catalog option key is `neon-rain`.
-- Fill animation metadata only when absent, preserving any existing payload/custom metadata.
update public.appearance_options as background_option
set payload = background_option.payload || jsonb_strip_nulls(jsonb_build_object(
      'legacy_id', case when background_option.payload ? 'legacy_id' then null else 'neon' end,
      'motion_key', case when background_option.payload ? 'motion_key' then null else 'rain' end
    )),
    updated_at = now()
where background_option.group_key = 'background'
  and background_option.option_key = 'neon-rain'
  and (not (background_option.payload ? 'legacy_id') or not (background_option.payload ? 'motion_key'));

-- JSON keys are translated to the canonical database keys consumed by shared/appearance.ts.
-- In particular: darkBase -> dark_base, accentTheme -> accent_theme,
-- background `neon` -> catalog key `neon-rain`, cornerTickLengthPx -> frameTickLengthPx.
insert into public.appearance_settings
  (scope_key, source_preset_key, schema_version, appearance, updated_at)
values
  (
    'bb-store',
    'bb-store-neon-arcade',
    1,
    jsonb_build_object(
      'layers', jsonb_build_object(
        'dark_base', 'graphite',
        'accent_theme', 'ice-gold',
        'background', 'neon-rain',
        'card_material', 'gradient',
        'frame', 'rails',
        'state', 'arcade',
        'button_style', 'outline'
      ),
      'controls', jsonb_build_object(
        'cardRadiusPx', 18,
        'cardGlowPx', 48,
        'borderWidthPx', 1,
        'frameTickLengthPx', 30,
        'backgroundOpacity', 0.85,
        'menuOpacity', 0.72,
        'menuBlurPx', 14,
        'buttonRadiusPx', 28,
        'buttonGlowPx', 14
      )
    ),
    now()
  )
on conflict (scope_key) do update
set source_preset_key = excluded.source_preset_key,
    schema_version = excluded.schema_version,
    appearance = excluded.appearance,
    updated_at = now();

commit;

-- Optional verification:
-- select source_preset_key, appearance from public.appearance_settings where scope_key = 'bb-store';
-- select option_key, payload from public.appearance_options where group_key = 'background' and option_key = 'neon-rain';
-- select option_key, payload from public.appearance_options where group_key = 'state' and option_key = 'arcade';
