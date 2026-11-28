import 'server-only';
import { cache } from 'react';
import { dbConfigured, ensureSchema, q } from '../db';
import { contentSchema, defaultContent, type ContentSection, type SiteContent } from './types';

/**
 * One JSONB row per content section in `cms_content`. Reads never throw: if
 * Neon is down or a row no longer validates, that section falls back to the
 * bundled default, so the public page always renders. Writes throw so the
 * admin sees the error.
 */
function merge(rows: { key: string; data: unknown }[]): SiteContent {
  const content = defaultContent();
  const shape = contentSchema.shape;
  for (const row of rows) {
    if (!(row.key in shape)) continue;
    const key = row.key as ContentSection;
    const parsed = shape[key].safeParse(row.data);
    if (parsed.success) (content as Record<ContentSection, unknown>)[key] = parsed.data;
    else console.error('[cms] stored section failed validation, using default', { key });
  }
  return content;
}

export const getContent = cache(async (): Promise<{ content: SiteContent; source: 'db' | 'default' }> => {
  if (!dbConfigured()) return { content: defaultContent(), source: 'default' };
  try {
    await ensureSchema();
    const rows = await q<{ key: string; data: unknown }>('select key, data from cms_content');
    return { content: merge(rows), source: 'db' };
  } catch (error) {
    console.error('[cms] read failed, using defaults', { error: String(error) });
    return { content: defaultContent(), source: 'default' };
  }
});

export async function saveSection(key: ContentSection | '_feed', data: unknown): Promise<void> {
  if (!dbConfigured()) throw new Error('DATABASE_URL belum diset, perubahan tidak bisa disimpan.');
  await ensureSchema();
  await q(
    `insert into cms_content (key, data, updated_at) values ($1, $2::jsonb, now())
     on conflict (key) do update set data = excluded.data, updated_at = now()`,
    [key, JSON.stringify(data)],
  );
}

export async function resetSection(key: ContentSection): Promise<void> {
  if (!dbConfigured()) throw new Error('DATABASE_URL belum diset.');
  await ensureSchema();
  await q('delete from cms_content where key = $1', [key]);
}

/** Raw read of the feed cache row (not part of the editable content). */
export async function readRow<T>(key: string): Promise<{ data: T; updatedAt: string } | null> {
  if (!dbConfigured()) return null;
  try {
    await ensureSchema();
    const rows = await q<{ data: T; updated_at: string }>('select data, updated_at from cms_content where key = $1', [key]);
    return rows[0] ? { data: rows[0].data, updatedAt: String(rows[0].updated_at) } : null;
  } catch {
    return null;
  }
}
