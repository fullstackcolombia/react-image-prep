/** Keeps an animated file animated, removing only its metadata (IP-06). */
import type { Bytes } from './bytes';
import { ImagePrepError } from './errors';
import type { ImageHeader } from './header';
import type { ResolvedOptions } from './options';
import { buildResult } from './output';
import { stripMetadata } from './strip';
import type { PreparedImage, PrepareOptions } from './types';

/** @throws {ImagePrepError} `decode-failed` or `cannot-reach-size`. */
export function keepAnimation(
  input: Blob,
  bytes: Bytes,
  header: ImageHeader,
  options: ResolvedOptions,
  fileName: PrepareOptions['fileName'],
): PreparedImage {
  const clean = stripMetadata(bytes, header.type);
  if (!clean) {
    throw new ImagePrepError('decode-failed', 'The animated image is damaged.');
  }
  if (clean.length > options.maxBytes) {
    throw new ImagePrepError(
      'cannot-reach-size',
      'The animated image exceeds `maxBytes` and cannot be compressed without losing frames.',
    );
  }
  const changed = clean.length !== bytes.length || clean.some((value, i) => value !== bytes[i]);
  // Browsers orient PNG by its tag (kept above), so report the size as displayed.
  const turned = header.type === 'image/png' && header.orientation >= 5;
  const details = {
    width: turned ? header.height : header.width,
    height: turned ? header.width : header.height,
    type: header.type as string,
    action: changed ? ('metadata-stripped' as const) : ('untouched' as const),
  };
  return buildResult(input, clean, details, fileName);
}
