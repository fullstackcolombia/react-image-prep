/** Canvas allocation, release and pixel inspection (IP-04). */
import { ImagePrepError } from './errors';
import type { Size } from './geometry';

export interface Surface {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
}

/** Frees the backing store now instead of waiting for garbage collection (iOS memory budget). */
export function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

/** @throws {ImagePrepError} `encode-failed` when the browser cannot provide the canvas. */
export function createSurface({ width, height }: Size): Surface {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    releaseCanvas(canvas);
    throw new ImagePrepError('encode-failed', 'The browser could not create a canvas.');
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  return { canvas, context };
}

/** RGBA values of a 32 x 32 reduction of the image. */
export function samplePixels(image: CanvasImageSource): Uint8ClampedArray {
  const { canvas, context } = createSurface({ width: 32, height: 32 });
  try {
    context.drawImage(image, 0, 0, 32, 32);
    return context.getImageData(0, 0, 32, 32).data;
  } finally {
    releaseCanvas(canvas);
  }
}

/** True when any pixel is not fully opaque. Reads in bands to limit the extra memory. */
export function hasTransparency({ canvas, context }: Surface): boolean {
  const band = 256;
  for (let y = 0; y < canvas.height; y += band) {
    const height = Math.min(band, canvas.height - y);
    const { data } = context.getImageData(0, y, canvas.width, height);
    for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) return true;
  }
  return false;
}
