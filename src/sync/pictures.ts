import { t } from '../lib/i18n';
import type { PictureKind } from '../lib/profile';
import { getSupabase } from './client';

export type Pictures = Partial<Record<PictureKind, string>>;

const TABLE = 'profile_pictures';
/** The project hasn't run the SQL for photos yet. */
const isMissing = (code?: string) => code === 'PGRST205' || code === '42P01';

async function table() {
  const client = await getSupabase();
  if (!client) throw new Error(t('Photos need an account.'));
  return client.from(TABLE);
}

/** The learner's own photos. The server only ever returns the caller's. */
export async function fetchPictures(): Promise<Pictures> {
  const { data, error } = await (await table()).select('kind, data');
  if (error && isMissing(error.code)) return {};
  if (error) throw new Error(error.message);
  return Object.fromEntries((data as { kind: PictureKind; data: string }[]).map((row) => [row.kind, row.data]));
}

export async function savePicture(kind: PictureKind, data: string): Promise<void> {
  const { error } = await (await table()).upsert({ kind, data }, { onConflict: 'user_id,kind' });
  if (error) throw new Error(isMissing(error.code) ? t('Photos aren’t open on this site yet. Choose a picture instead.') : error.message);
}

export async function deletePicture(kind: PictureKind): Promise<void> {
  const { error } = await (await table()).delete().eq('kind', kind);
  if (error) throw new Error(error.message);
}
