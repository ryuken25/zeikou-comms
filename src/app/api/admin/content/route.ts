import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { currentAdmin } from '@/lib/adminAuth';
import { getContent, resetSection, saveSection } from '@/lib/content/store';
import { contentSchema, CONTENT_SECTIONS, type ContentSection } from '@/lib/content/types';
import { COPY } from '@/lib/content/copy';
import { getTracks } from '@/lib/youtube';
import { dbConfigured } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'no-store' };

export async function GET() {
  if (!(await currentAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  const { content, source } = await getContent();
  const { tracks, live, failed } = await getTracks(content, { includeHidden: true }).catch(() => ({ tracks: [], live: false, failed: [] }));
  return NextResponse.json(
    {
      ok: true,
      content,
      source,
      tracks,
      live,
      failed,
      defaults: COPY,
      dbOk: dbConfigured(),
      blobOk: Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim()),
    },
    { headers: noStore },
  );
}

export async function PUT(req: Request) {
  if (!(await currentAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { section?: string; data?: unknown } | null;
  const section = body?.section as ContentSection | undefined;
  if (!section || !CONTENT_SECTIONS.includes(section)) return NextResponse.json({ ok: false, error: 'Bagian tidak dikenal.' }, { status: 400 });
  const parsed = contentSchema.shape[section].safeParse(body?.data);
  if (!parsed.success) {
    const msg = parsed.error.issues[0];
    return NextResponse.json({ ok: false, error: `Data tidak valid: ${msg?.message ?? 'cek isian'} (${msg?.path.join('.') ?? ''})` }, { status: 400 });
  }
  try {
    await saveSection(section, parsed.data);
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : 'Gagal menyimpan.' }, { status: 500 });
  }
  revalidatePath('/');
  return NextResponse.json({ ok: true, data: parsed.data }, { headers: noStore });
}

export async function DELETE(req: Request) {
  if (!(await currentAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  const section = new URL(req.url).searchParams.get('section') as ContentSection | null;
  if (!section || !CONTENT_SECTIONS.includes(section)) return NextResponse.json({ ok: false, error: 'Bagian tidak dikenal.' }, { status: 400 });
  await resetSection(section);
  revalidatePath('/');
  return NextResponse.json({ ok: true });
}
