/** Decodes a blob into an image element (IP-04). */
import { abortable } from './abort';

/** The object URL is revoked and the handlers detached however the load ends. */
export async function loadImage(blob: Blob, signal?: AbortSignal): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  const image = new Image();
  let loaded = false;
  try {
    await abortable(
      new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = (event) => reject(event);
        image.src = url;
      }),
      signal,
    );
    if (!(image.naturalWidth > 0 && image.naturalHeight > 0)) throw new Error('Empty image');
    // `load` does not mean the pixels are ready: on a truncated JPEG, Chrome's first full-size
    // draw paints nothing unless `decode()` ran first. A rejection is left to the blank check.
    if (typeof image.decode === 'function') {
      await abortable(
        image.decode().catch(() => undefined),
        signal,
      );
    }
    loaded = true;
    return image;
  } finally {
    image.onload = image.onerror = null;
    // Stops a pending download when the load failed or was aborted.
    if (!loaded) image.src = '';
    URL.revokeObjectURL(url);
  }
}
