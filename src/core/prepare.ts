/** `prepareImage`: the single entry point of the engine (IP-06). */
import { abortable, throwIfAborted } from './abort';
import { keepAnimation } from './animation';
import type { Bytes } from './bytes';
import { hasTransparency, releaseCanvas } from './canvas';
import { compressToLimit, type CompressJob } from './compress';
import { createEncoder } from './encode';
import { ImagePrepError } from './errors';
import { fitSize, orientSize, type Size } from './geometry';
import { readHeader } from './header';
import { resolveOptions, type ResolvedOptions } from './options';
import { buildResult } from './output';
import { renderImage } from './render';
import { assertSafeSize, openSource, type Source } from './source';
import type { OutputType, PreparedImage, PrepareOptions } from './types';

async function encodeSource(
  input: Blob,
  source: Source,
  options: ResolvedOptions,
  { signal, fileName }: PrepareOptions,
): Promise<PreparedImage> {
  const { image, orientation, header, stripped, external } = source;
  const oriented = orientSize(
    { width: image.naturalWidth, height: image.naturalHeight },
    orientation,
  );
  const target = fitSize(oriented, options.maxWidth, options.maxHeight);
  // Decided on the first render, which is always the full target size.
  let transparent: boolean | undefined;
  let wanted: OutputType = 'image/jpeg';

  const withEncoder: CompressJob['withEncoder'] = async (size: Size, work) => {
    throwIfAborted(signal);
    const surface = renderImage(source, size);
    try {
      transparent ??= header.type !== 'image/jpeg' && hasTransparency(surface);
      wanted = options.type === 'auto' ? (transparent ? 'image/png' : 'image/jpeg') : options.type;
      const { background } = options;
      return await work(createEncoder(surface, wanted, { transparent, background, signal }));
    } finally {
      releaseCanvas(surface.canvas);
    }
  };

  const unchanged =
    orientation === 1 && target.width === oriented.width && target.height === oriented.height;
  // The original without metadata is a candidate only if nothing had to change.
  if (unchanged && !header.animated && stripped && stripped.length <= options.maxBytes) {
    const blob = await withEncoder(target, (encoder) => encoder.encode(options.quality));
    throwIfAborted(signal);
    // `auto` accepts the source format; an explicit `type` is honoured.
    const sameFormat = options.type === 'auto' || wanted === header.type;
    if (sameFormat && blob.size >= stripped.length) {
      const action = external ? ('reencoded' as const) : ('metadata-stripped' as const);
      const details = { ...target, type: header.type as string, action };
      return buildResult(input, stripped, details, fileName);
    }
    if (blob.size <= options.maxBytes) {
      const details = { ...target, type: blob.type, action: 'reencoded' as const };
      return buildResult(input, blob, details, fileName);
    }
  }

  const { blob, width, height } = await compressToLimit({ ...options, size: target, withEncoder });
  throwIfAborted(signal);
  const details = { width, height, type: blob.type, action: 'reencoded' as const };
  return buildResult(input, blob, details, fileName);
}

async function run(input: Blob, options: PrepareOptions): Promise<PreparedImage> {
  const { signal } = options;
  throwIfAborted(signal);
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new ImagePrepError(
      'unsupported-environment',
      'Images can only be prepared in a browser.',
    );
  }
  const resolved = resolveOptions(options);
  let bytes: Bytes;
  try {
    bytes = new Uint8Array(await abortable(input.arrayBuffer(), signal));
  } catch (error) {
    throwIfAborted(signal);
    throw new ImagePrepError('decode-failed', 'The file could not be read.', error);
  }
  const header = readHeader(bytes);
  if (!header.type || header.type === 'image/svg+xml') {
    throw new ImagePrepError('unsupported-type', 'The file is not a supported image.');
  }
  if (header.animated) {
    if (resolved.animated === 'reject') {
      throw new ImagePrepError('animated-rejected', 'Animated images are not accepted.');
    }
    if (resolved.animated === 'keep') {
      return keepAnimation(input, bytes, header, resolved, options.fileName);
    }
  }
  assertSafeSize(header.width, header.height);
  const source = await openSource(input, bytes, header, options);
  throwIfAborted(signal);
  return encodeSource(input, source, resolved, options);
}

/**
 * Prepares an image for upload: upright, resized, under `maxBytes` and without metadata.
 *
 * With `animated: 'keep'` (default) an animated GIF, WebP or PNG is not recompressed: only its
 * metadata is removed (`metadata-stripped`, or `untouched` if it had none).
 * A still JPEG, PNG or WebP that needed no rotation or resizing, and no conversion requested
 * through `type`, is returned without its metadata when re-encoding would not be smaller.
 *
 * @param file Any `File` or `Blob`; its type is detected from the bytes.
 * @returns The new file and what was done to it.
 * @throws {ImagePrepError} Always; branch on `code`.
 */
export async function prepareImage(
  file: Blob,
  options: PrepareOptions = {},
): Promise<PreparedImage> {
  try {
    return await run(file, options);
  } catch (error) {
    throwIfAborted(options.signal);
    if (error instanceof ImagePrepError) throw error;
    throw new ImagePrepError('encode-failed', 'The image could not be prepared.', error);
  }
}
