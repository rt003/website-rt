-- =====================================================================
-- Migration 16: Site Theme Preference on rt_profile
--               Default: 'sage_coastal' (#657166, #99CDD8, #DAEBE3,
--                                        #FDE8D3, #F3C3B2, #CFD6C4)
-- =====================================================================

alter table public.rt_profile
  add column if not exists site_theme text not null default 'sage_coastal';

alter table public.rt_profile
  drop constraint if exists rt_profile_site_theme_check;

alter table public.rt_profile
  add constraint rt_profile_site_theme_check
  check (site_theme in ('sage_coastal', 'emerald_asri', 'navy_pemerintahan'));

update public.rt_profile
set site_theme = 'sage_coastal'
where id = 1;
