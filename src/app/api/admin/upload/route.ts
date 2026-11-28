import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { put } from '@vercel/blob';
import { currentAdmin } from '@/lib/adminAuth';

export const runtime = 'nodejs';

const TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif' };
const MAX = 4 * 1024 * 1024;

/** One image in, one public Vercel Blob URL out. The browser already resized it. */
export async function POST(req: Request) {
  if (!(await currentAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({ ok: false, error: 'Penyimpanan gambar belum dikonfigurasi.' }, { status: 503 });
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return NextResponse.json({ ok: false, error: 'Tidak ada file.' }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return NextResponse.json({ ok: false, error: 'Pakai JPG, PNG, WebP atau GIF.' }, { status: 415 });
  if (file.size > MAX) return NextResponse.json({ ok: false, error: 'File terlalu besar (maks 4 MB).' }, { status: 413 });
  const bytes = Buffer.from(await file.arrayBuffer());
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 24);
  try {
    const blob = await put(`media/${hash}.${ext}`, bytes, {
      access: 'public',
      contentType: file.type,
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 31536000,
    });
    return NextResponse.json({ ok: true, url: blob.url });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : 'Upload gagal.' }, { status: 500 });
  }
}
