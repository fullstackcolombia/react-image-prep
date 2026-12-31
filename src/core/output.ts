/** Output naming and result assembly (IP-05, IP-06). */
import { ImagePrepError } from './errors';
import type { PreparedImage, PrepareOptions } from './types';

const EXTENSIONS: Record<string, string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'image/gif': ['gif'],
  'image/heic': ['heic', 'heif'],
  'image/avif': ['avif'],
};

/** Keeps the name when its extension already matches the type; otherwise replaces it. */
export function defaultFileName(original: string, type: string): string {
  const allowed = EXTENSIONS[type] ?? [];
  const dot = original.lastIndexOf('.');
  const extension = dot > 0 ? original.slice(dot + 1).toLowerCase() : '';
  if (allowed.includes(extension)) return original;
  const base = (dot > 0 ? original.slice(0, dot) : original) || 'image';
  return `${base}.${allowed[0] ?? 'bin'}`;
}

/** A custom `fileName` result is used as is; an empty one falls back to the default. */
export function buildResult(
  input: Blob,
  data: Blob | Uint8Array<ArrayBuffer>,
  details: Pick<PreparedImage, 'width' | 'height' | 'type' | 'action'>,
  fileName: PrepareOptions['fileName'],
): PreparedImage {
  const original = input instanceof File ? input.name : '';
  let name: string;
  try {
    name = fileName?.(original, details.type) || defaultFileName(original, details.type);
  } catch (error) {
    throw new ImagePrepError('encode-failed', 'The `fileName` option threw an error.', error);
  }
  const lastModified = input instanceof File ? input.lastModified : Date.now();
  const file = new File([data], name, { type: details.type, lastModified });
  return { ...details, file, originalSize: input.size, size: file.size };
}
