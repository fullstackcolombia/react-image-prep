/** Canvas encoding with verification of the real output type (IP-05). */
import { abortable } from './abort';
import type { Surface } from './canvas';
import { ImagePrepError } from './errors';
import type { OutputType } from './types';

export interface Encoder {
  /** Type the next call will produce; it changes if the browser cannot encode WebP. */
  readonly type: OutputType;
  encode(quality: number): Promise<Blob>;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob && blob.size > 0
          ? resolve(blob)
          : reject(new ImagePrepError('encode-failed', 'The browser could not encode the image.')),
      type,
      quality,
    );
  });
}

export function createEncoder(
  { canvas, context }: Surface,
  wanted: OutputType,
  options: { transparent: boolean; background: string; signal?: AbortSignal },
): Encoder {
  let type = wanted;
  let flattened = false;

  // Painted behind the existing pixels; an invalid colour leaves the white fallback in place.
  const flatten = () => {
    if (flattened || type !== 'image/jpeg') return;
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#ffffff';
    context.fillStyle = options.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'source-over';
    flattened = true;
  };

  const encode = async (quality: number): Promise<Blob> => {
    flatten();
    const blob = await abortable(toBlob(canvas, type, quality), options.signal);
    if (blob.type === type) return blob;
    if (type !== 'image/webp') {
      throw new ImagePrepError('encode-failed', `The browser cannot encode ${type}.`);
    }
    type = options.transparent ? 'image/png' : 'image/jpeg';
    return encode(quality);
  };

  return {
    get type() {
      return type;
    },
    encode,
  };
}
