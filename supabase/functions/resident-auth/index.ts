import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function calculateAge(birthDateStr: string): number {
  const dob = new Date(`${birthDateStr}T00:00:00Z`);
  if (Number.isNaN(dob.getTime())) return 0;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Metode tidak diizinkan.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Konfigurasi server autentikasi belum siap.' }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: 'Format permintaan tidak valid.' }, 400);
  }

  const action = String(payload.action || '');

  // =====================================================================
  // ACTION 1: SELF-ACTIVATION USING NIK + BIRTH DATE (RESIDENTS OF RT 003)
  // =====================================================================
  if (action === 'activate') {
    const rawNik = String(payload.nik || '').replace(/\D/g, '');
    const birthDate = String(payload.birth_date || '').trim();
    const password = String(payload.password || '');

    if (!/^\d{16}$/.test(rawNik)) {
      return jsonResponse({ error: 'NIK harus terdiri dari tepat 16 digit angka.' }, 400);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
      return jsonResponse({ error: 'Format tanggal lahir tidak valid.' }, 400);
    }
    if (password.length < 6) {
      return jsonResponse({ error: 'Kata sandi baru minimal 6 karakter.' }, 400);
    }

    const { data: member, error: memberErr } = await supabaseAdmin
      .from('family_members')
      .select(
        'id, household_id, full_name, nik, birth_date, marital_status, status, households(house_code, phone)'
      )
      .eq('nik', rawNik)
      .eq('status', 'aktif')
      .maybeSingle();

    if (memberErr || !member || member.birth_date !== birthDate) {
      return jsonResponse(
        {
          error:
            'NIK atau Tanggal Lahir tidak cocok dengan data Kartu Keluarga RT 003. Pastikan data KK Anda sudah dicatat Sekretaris RT.',
        },
        401
      );
    }

    const age = calculateAge(birthDate);
    const marital = String(member.marital_status || 'Belum Kawin').toLowerCase();
    const isMarriedOrEverMarried = marital !== 'belum kawin' && marital !== '';
    if (age < 17 && !isMarriedOrEverMarried) {
      return jsonResponse(
        {
          error:
            'Aktivasi akun mandiri hanya tersedia bagi anggota keluarga berusia minimal 17 tahun atau sudah menikah.',
        },
        403
      );
    }

    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('nik', rawNik)
      .maybeSingle();

    if (existingProfile) {
      return jsonResponse(
        {
          error:
            'Akun dengan NIK ini sudah aktif. Silakan masuk menggunakan NIK & kata sandi Anda, atau hubungi Sekretaris RT jika lupa kata sandi.',
        },
        409
      );
    }

    const loginEmail = `${rawNik}@warga.rt003.id`;
    const houseInfo = Array.isArray(member.households)
      ? member.households[0]
      : member.households;

    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: loginEmail,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: member.full_name,
        requested_house_code: houseInfo?.house_code || '',
      },
    });

    if (createErr || !created?.user) {
      const msg = createErr?.message || 'Gagal membuat akun warga.';
      if (msg.toLowerCase().includes('already been registered')) {
        return jsonResponse(
          {
            error:
              'Akun dengan NIK ini sudah terdaftar. Silakan langsung masuk menggunakan NIK dan kata sandi Anda.',
          },
          409
        );
      }
      return jsonResponse({ error: msg }, 500);
    }

    const { error: profErr } = await supabaseAdmin
      .from('profiles')
      .upsert(
        {
          id: created.user.id,
          full_name: member.full_name,
          email: loginEmail,
          nik: rawNik,
          phone: houseInfo?.phone || null,
          requested_house_code: houseInfo?.house_code || null,
          household_id: member.household_id,
          family_member_id: member.id,
          role: 'warga',
          is_verified: true,
        },
        { onConflict: 'id' }
      );

    if (profErr) {
      return jsonResponse({ error: 'Akun dibuat namun gagal menautkan profil KK.' }, 500);
    }

    return jsonResponse({
      success: true,
      login_email: loginEmail,
      full_name: member.full_name,
      house_code: houseInfo?.house_code || null,
    });
  }

  // =====================================================================
  // ACTION 2: ADMIN PASSWORD RESET (super_admin, ketua_rt, sekretaris)
  // =====================================================================
  if (action === 'reset_password') {
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return jsonResponse({ error: 'Token otorisasi tidak ditemukan.' }, 401);
    }

    const { data: callerAuth, error: authErr } = await supabaseAdmin.auth.getUser(token);
    if (authErr || !callerAuth?.user) {
      return jsonResponse({ error: 'Sesi login tidak valid.' }, 401);
    }

    const { data: callerProfile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', callerAuth.user.id)
      .maybeSingle();

    const callerRole = callerProfile?.role || 'warga';
    if (!['super_admin', 'ketua_rt', 'sekretaris'].includes(callerRole)) {
      return jsonResponse(
        { error: 'Hanya Administrator Sistem, Ketua RT, atau Sekretaris yang berwenang mereset kata sandi.' },
        403
      );
    }

    const targetUserId = String(payload.target_user_id || '').trim();
    const newPassword = String(payload.new_password || '');
    if (!targetUserId || newPassword.length < 6) {
      return jsonResponse({ error: 'Pengguna target atau kata sandi baru (min. 6 karakter) tidak valid.' }, 400);
    }

    const { data: targetProfile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', targetUserId)
      .maybeSingle();

    if (targetProfile?.role === 'super_admin' && callerRole !== 'super_admin') {
      return jsonResponse({ error: 'Tidak berwenang mereset kata sandi Administrator Sistem.' }, 403);
    }

    const { error: resetErr } = await supabaseAdmin.auth.admin.updateUserById(targetUserId, {
      password: newPassword,
    });

    if (resetErr) {
      return jsonResponse({ error: resetErr.message || 'Gagal mereset kata sandi.' }, 500);
    }

    return jsonResponse({ success: true });
  }

  return jsonResponse({ error: 'Aksi tidak dikenal.' }, 400);
});
