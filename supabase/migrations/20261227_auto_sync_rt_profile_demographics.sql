-- Auto-sync public aggregate demographics in rt_profile from private households & family_members tables
-- Guarantees single source of truth (Opsi A) without exposing private resident tables to anon/public users.

CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.sync_rt_profile_demographics()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_total_kk integer;
  v_total_male integer;
  v_total_female integer;
  v_now_wib timestamp;
  v_months text[] := ARRAY[
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  v_period text;
BEGIN
  SELECT count(*)::integer
  INTO v_total_kk
  FROM public.households
  WHERE occupancy_status <> 'kosong';

  SELECT
    count(*) FILTER (WHERE gender = 'L')::integer,
    count(*) FILTER (WHERE gender = 'P')::integer
  INTO v_total_male, v_total_female
  FROM public.family_members
  WHERE status = 'aktif';

  v_now_wib := now() AT TIME ZONE 'Asia/Jakarta';
  v_period := v_months[EXTRACT(MONTH FROM v_now_wib)::integer] || ' ' || EXTRACT(YEAR FROM v_now_wib)::integer::text;

  UPDATE public.rt_profile
  SET
    total_kk = COALESCE(v_total_kk, 0),
    total_male = COALESCE(v_total_male, 0),
    total_female = COALESCE(v_total_female, 0),
    stats_period = v_period,
    updated_at = now()
  WHERE id = 1;
END;
$$;

REVOKE ALL ON FUNCTION private.sync_rt_profile_demographics() FROM PUBLIC;

CREATE OR REPLACE FUNCTION private.trg_sync_rt_profile_demographics()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.sync_rt_profile_demographics();
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.trg_sync_rt_profile_demographics() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_households_sync_rt_demographics ON public.households;
CREATE TRIGGER trg_households_sync_rt_demographics
AFTER INSERT OR UPDATE OR DELETE ON public.households
FOR EACH STATEMENT
EXECUTE FUNCTION private.trg_sync_rt_profile_demographics();

DROP TRIGGER IF EXISTS trg_family_members_sync_rt_demographics ON public.family_members;
CREATE TRIGGER trg_family_members_sync_rt_demographics
AFTER INSERT OR UPDATE OR DELETE ON public.family_members
FOR EACH STATEMENT
EXECUTE FUNCTION private.trg_sync_rt_profile_demographics();

-- Initial backfill so rt_profile immediately reflects real households & family_members data
SELECT private.sync_rt_profile_demographics();
