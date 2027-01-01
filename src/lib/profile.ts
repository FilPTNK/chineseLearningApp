import { t } from './i18n';
/** Pictures on the account page. The chosen ones are names in the settings, so they sync; photos have their own table. */
export const AVATARS = ['panda', 'tiger', 'rabbit', 'fox', 'cat', 'monkey', 'crane', 'dragon'] as const;
export type AvatarName = (typeof AVATARS)[number];
export const COVERS = ['hills', 'concert', 'bamboo', 'river', 'lanterns', 'blossom'] as const;
export type CoverName = (typeof COVERS)[number];
/** What the settings hold when the learner's own photo is used. */
export const PHOTO = 'photo';

export const isAvatar = (value: unknown): value is AvatarName => AVATARS.includes(value as AvatarName);
export const coverOf = (value: unknown): CoverName => (COVERS.includes(value as CoverName) ? (value as CoverName) : 'hills');

export type PictureKind = 'avatar' | 'cover';
export const PICTURE_SIZE: Record<PictureKind, [width: number, height: number]> = { avatar: [320, 320], cover: [1280, 384] };
/** The longest data URL the server takes (supabase/migrations). */
export const MAX_PICTURE = 400_000;

/** The middle of a picture, as large as possible in the shape wanted: x, y, width and height in the original. */
export function crop(width: number, height: number, [w, h]: [number, number]): [number, number, number, number] {
  const scale = Math.min(width / w, height / h);
  const cut: [number, number] = [w * scale, h * scale];
  return [(width - cut[0]) / 2, (height - cut[1]) / 2, ...cut];
}

/** Cuts and shrinks a photo in the browser. Drawing it again also leaves out where and when it was taken. */
export async function shrinkPhoto(file: Blob, kind: PictureKind): Promise<string> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error(t('That file can’t be read as a picture. Try a JPG or PNG.'));
  });
  const [width, height] = PICTURE_SIZE[kind];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext('2d')!;
  // See-through pictures would turn black as JPEG.
  pen.fillStyle = 'white';
  pen.fillRect(0, 0, width, height);
  pen.drawImage(image, ...crop(image.width, image.height, [width, height]), 0, 0, width, height);
  image.close();
  for (const quality of [0.85, 0.7, 0.5]) {
    const data = canvas.toDataURL('image/jpeg', quality);
    if (data.length <= MAX_PICTURE) return data;
  }
  throw new Error(t('That picture is too large. Try another one.'));
}
