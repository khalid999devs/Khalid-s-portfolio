import imageCompression from 'browser-image-compression';
import libraryUrl from 'browser-image-compression/dist/browser-image-compression.js?url';

export async function handleCompressImg(imageFile, maxSize, widthOrHeight) {
  const options = {
    maxSizeMB: maxSize,
    maxWidthOrHeight: widthOrHeight,
    useWebWorker: true,
    // Its worker takes the code from a CDN otherwise, and that runs beside the session of the admin.
    libURL: new URL(libraryUrl, window.location.href).href,
  };
  try {
    const compressedFile = await imageCompression(imageFile, options);

    return compressedFile;
  } catch (error) {
    console.error('Image compression error:', error);
  }
}
