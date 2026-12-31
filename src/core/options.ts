/**
 * Option defaults and sanitising (IP-06).
 * Unusable numbers fall back to the default, except `maxBytes`: ignoring a size limit would break
 * the "met or reported" promise, so NaN, zero and negatives make the limit unreachable.
 */
import type { PrepareOptions } from './types';

export interface ResolvedOptions {
  maxWidth: number;
  maxHeight: number;
  maxBytes: number;
  type: NonNullable<PrepareOptions['type']>;
  quality: number;
  minQuality: number;
  background: string;
  animated: NonNullable<PrepareOptions['animated']>;
}

const TYPES = ['image/jpeg', 'image/webp', 'image/png', 'auto'];
const ANIMATED = ['keep', 'flatten', 'reject'];

const side = (value: number | undefined): number =>
  value !== undefined && value >= 1 ? Math.floor(value) : 2048;

const unit = (value: number | undefined, fallback: number): number =>
  value === undefined || Number.isNaN(value) ? fallback : Math.min(1, Math.max(0, value));

/** Applies defaults: sides below 1 mean 2048, `Infinity` means no limit, qualities are clamped. */
export function resolveOptions(options: PrepareOptions): ResolvedOptions {
  const { maxBytes, type = 'auto', animated = 'keep' } = options;
  const quality = unit(options.quality, 0.82);
  return {
    maxWidth: side(options.maxWidth),
    maxHeight: side(options.maxHeight),
    maxBytes: maxBytes === undefined ? Infinity : maxBytes > 0 ? maxBytes : 0,
    type: TYPES.includes(type) ? type : 'auto',
    quality,
    minQuality: Math.min(quality, unit(options.minQuality, 0.5)),
    background: options.background ?? '#ffffff',
    animated: ANIMATED.includes(animated) ? animated : 'keep',
  };
}
