/**
 * Turns the input into a decoded image plus the orientation still to be applied (IP-04).
 *
 * The result must look as the browser shows the input. JPEG: the EXIF block is removed before
 * decoding and the engine rotates on the canvas, so orientation is applied exactly once. Other
 * formats are not oriented consistently (Chrome ignores the WebP tag), so when tagged they are
 * decoded untouched and left to the browser, as are files too damaged to strip.
 */
import { throwIfAborted, abortable } from './abort';
import type { Bytes } from './bytes';
import { ImagePrepError } from './errors';
import { MAX_CANVAS_AREA } from './geometry';
import { readHeader, type ImageHeader } from './header';
import { loadImage } from './load';
import { stripMetadata } from './strip';

/** Above this many pixels decoding alone can exhaust the tab, so the file is refused. */
export const MAX_SOURCE_PIXELS = MAX_CANVAS_AREA * 16;

export interface Source {
  image: HTMLImageElement;
  header: ImageHeader;
  orientation: number;
  /** Original without metadata, only when it can be delivered instead of a re-encode. */
  stripped: Bytes | null;
  /** True when the `decode` option produced the pixels. */
  external: boolean;
}

export function assertSafeSize(width: number, height: number): void {
  if (width * height > MAX_SOURCE_PIXELS) {
    throw new ImagePrepError('input-too-large', `The image is too large (${width}x${height}).`);
  }
}

async function decodeBytes(
  bytes: Bytes,
  header: ImageHeader,
  signal: AbortSignal | undefined,
): Promise<Source> {
  assertSafeSize(header.width, header.height);
  const jpeg = header.type === 'image/jpeg';
  const clean = !jpeg && header.orientation !== 1 ? null : stripMetadata(bytes, header.type);
  const blob = new Blob([clean ?? bytes], { type: header.type ?? '' });
  const image = await loadImage(blob, signal);
  assertSafeSize(image.naturalWidth, image.naturalHeight);
  const orientation = jpeg && clean ? header.orientation : 1;
  // A static GIF is always re-encoded, and a truncated JPEG must not be passed through.
  const deliverable = header.type !== 'image/gif' && (!jpeg || endsWithEoi(clean));
  const stripped = deliverable ? clean : null;
  return { image, header, stripped, orientation, external: false };
}

const endsWithEoi = (bytes: Bytes | null): boolean =>
  bytes?.at(-2) === 0xff && bytes.at(-1) === 0xd9;

const asDecodeError = (error: unknown): ImagePrepError =>
  error instanceof ImagePrepError
    ? error
    : new ImagePrepError('decode-failed', 'The image could not be decoded.', error);

async function decodeExternally(
  file: Blob,
  decode: (file: Blob) => Promise<Blob>,
  signal: AbortSignal | undefined,
): Promise<Source> {
  try {
    const output = await abortable(decode(file), signal);
    const bytes = new Uint8Array(await abortable(output.arrayBuffer(), signal));
    const header = readHeader(bytes);
    if (!header.type || header.type === 'image/svg+xml') {
      throw new ImagePrepError('decode-failed', 'The custom decoder did not return an image.');
    }
    return { ...(await decodeBytes(bytes, header, signal)), external: true };
  } catch (error) {
    throw asDecodeError(error);
  }
}

/** @throws {ImagePrepError} `heic-unsupported`, `decode-failed`, `input-too-large`, `aborted`. */
export async function openSource(
  file: Blob,
  bytes: Bytes,
  header: ImageHeader,
  options: { decode?: (file: Blob) => Promise<Blob>; signal?: AbortSignal },
): Promise<Source> {
  try {
    return await decodeBytes(bytes, header, options.signal);
  } catch (error) {
    throwIfAborted(options.signal);
    if (header.type !== 'image/heic' || error instanceof ImagePrepError) throw asDecodeError(error);
    if (options.decode) return decodeExternally(file, options.decode, options.signal);
    throw new ImagePrepError(
      'heic-unsupported',
      'This browser cannot read HEIC images. Provide the `decode` option to convert them.',
      error,
    );
  }
}
