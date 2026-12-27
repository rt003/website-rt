import { supabase } from '../lib/supabase';
import { compressImageForAttachment } from './secretariat';

const PAYMENT_ASSETS_BUCKET = 'rt-payment-assets';
const IPL_PROOFS_BUCKET = 'ipl-proofs';

/**
 * Upload official RT 003 QRIS image to private bucket rt-payment-assets.
 * Preserves sharp QR edges (keeps original if <= 1.5 MB, otherwise scales to max 1400px @ 0.94 quality).
 */
export async function uploadOfficialQrisImage(file) {
  if (!file) throw new Error('File gambar QRIS belum dipilih.');
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Gambar QRIS harus berformat JPG, PNG, atau WebP.');
  }

  let uploadFile = file;
  if (file.size > 1.5 * 1024 * 1024) {
    uploadFile = await compressImageForAttachment(file);
  }
  if (uploadFile.size > 2 * 1024 * 1024) {
    throw new Error('Ukuran gambar QRIS maksimal 2 MB.');
  }

  const ext =
    uploadFile.type === 'image/png'
      ? 'png'
      : uploadFile.type === 'image/webp'
      ? 'webp'
      : 'jpg';
  const storagePath = `qris/qris-rt003-${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from(PAYMENT_ASSETS_BUCKET)
    .upload(storagePath, uploadFile, {
      cacheControl: '3600',
      upsert: true,
      contentType: uploadFile.type,
    });
  if (error) throw error;
  return storagePath;
}

export async function removeOfficialQrisImage(path) {
  if (!path) return;
  await supabase.storage.from(PAYMENT_ASSETS_BUCKET).remove([path]);
}

export async function getSignedQrisImageUrl(path) {
  if (!path) return null;
  const { data, error } = await supabase.storage
    .from(PAYMENT_ASSETS_BUCKET)
    .createSignedUrl(path, 3600);
  if (error) throw error;
  return data?.signedUrl || null;
}

export async function downloadQrisImage(signedUrl, filename = 'QRIS-Kas-RT003-RW06.png') {
  if (!signedUrl) throw new Error('Gambar QRIS tidak tersedia.');
  const res = await fetch(signedUrl);
  if (!res.ok) throw new Error('Gagal mengunduh gambar QRIS.');
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(objUrl);
}

/**
 * Upload resident IPL payment proof (transfer screenshot / QRIS receipt) to private bucket ipl-proofs.
 * Path: <household_id>/<bill_id>-<timestamp>-<filename>
 */
export async function uploadIplPaymentProof(file, householdId, billId) {
  if (!file) throw new Error('File bukti bayar belum dipilih.');
  if (!householdId || !billId) throw new Error('Data tagihan rumah tidak valid.');
  const processed = await compressImageForAttachment(file);
  const cleanName = processed.name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 50);
  const storagePath = `${householdId}/${billId}-${Date.now()}-${cleanName}`;

  const { error } = await supabase.storage
    .from(IPL_PROOFS_BUCKET)
    .upload(storagePath, processed, {
      cacheControl: '3600',
      upsert: true,
      contentType: processed.type,
    });
  if (error) throw error;
  return storagePath;
}

export async function openIplPaymentProof(path) {
  if (!path) throw new Error('Bukti bayar tidak tersedia.');
  const { data, error } = await supabase.storage
    .from(IPL_PROOFS_BUCKET)
    .createSignedUrl(path, 600);
  if (error) throw error;
  if (!data?.signedUrl) throw new Error('Gagal membuat tautan aman bukti bayar.');
  window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
}
