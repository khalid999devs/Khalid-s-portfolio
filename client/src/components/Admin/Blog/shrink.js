import { handleCompressImg } from '../../../utils/FileProcessing/ImageCompression';

// Pictures get smaller before they travel. A photo may lose what nobody sees, a
// screenshot stays sharp, and a GIF is not touched because it would stop moving.

export const PICTURE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAXIMUM_BYTES = 20 * 1024 * 1024;
const PHOTO_MB = 0.9;
const PHOTO_SIDE = 2400;
const SHARP_SIDE = 2880;
const SHARP_BYTES = 1.2 * 1024 * 1024;

const drawn = async (bitmap, scale, type, quality) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
};

/** A PNG stays one while it is light. A heavy one becomes WebP with next to no loss. */
const shrinkPng = async (file) => {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, SHARP_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= SHARP_BYTES) return file;
    const tries = [
      ...(scale < 1 ? [await drawn(bitmap, scale, 'image/png')] : [file]),
      // Safari writes a PNG when it is asked for WebP. Then the smaller one wins.
      await drawn(bitmap, scale, 'image/webp', 0.94),
    ].filter(Boolean);
    return tries.sort((a, b) => a.size - b.size)[0];
  } finally {
    bitmap.close();
  }
};

/** Whether a file can be used at all, as words to show, or an empty string. */
export const pictureProblem = (file, { still = false } = {}) => {
  if (!PICTURE_TYPES.includes(file.type)) return 'Only PNG, JPEG, WebP and GIF pictures work here.';
  if (still && file.type === 'image/gif') return 'A cover cannot be a GIF.';
  if (file.type === 'image/gif' && file.size > MAXIMUM_BYTES) return 'This GIF is larger than 20 MB.';
  return '';
};

export const shrinkPicture = async (file) => {
  if (file.type === 'image/gif') return file;
  const smaller =
    file.type === 'image/png'
      ? await shrinkPng(file)
      : await handleCompressImg(file, PHOTO_MB, PHOTO_SIDE);
  // Without a result the browser could not read it. The server says what it is.
  const ready = smaller ?? file;
  if (ready.size > MAXIMUM_BYTES) throw new Error('This picture is larger than 20 MB.');
  return ready;
};
