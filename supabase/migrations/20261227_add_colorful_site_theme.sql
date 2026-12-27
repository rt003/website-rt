-- =====================================================================
-- Migration 17: Add 'colorful' Theme Option (Sunset Orange -> Berry
--               Magenta -> Royal Violet) and Set as Active Theme
-- =====================================================================

alter table public.rt_profile
  drop constraint if exists rt_profile_site_theme_check;

alter table public.rt_profile
  add constraint rt_profile_site_theme_check
  check (site_theme in ('colorful', 'sage_coastal', 'emerald_asri', 'navy_pemerintahan'));

alter table public.rt_profile
  alter column site_theme set default 'colorful';

update public.rt_profile
set site_theme = 'colorful'
where id = 1;
