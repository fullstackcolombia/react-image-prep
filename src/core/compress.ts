/** Fits the output under `maxBytes` by lowering quality first and dimensions second (IP-05). */
import { ImagePrepError } from './errors';
import { scaleSize, type Size } from './geometry';
import type { Encoder } from './encode';

const SIZE_ATTEMPTS = 8;
const QUALITY_STEPS = 5;

export interface Compressed extends Size {
  blob: Blob;
}

export interface CompressJob {
  size: Size;
  maxBytes: number;
  quality: number;
  minQuality: number;
  /** Renders at `size`, runs `work` with the encoder and releases the canvas. */
  withEncoder<T>(size: Size, work: (encoder: Encoder) => Promise<T>): Promise<T>;
}

/** Binary search for the highest quality that fits, given that `floor` already does. */
async function bestQuality(encoder: Encoder, job: CompressJob, floor: Blob): Promise<Blob> {
  let best = floor;
  let low = job.minQuality;
  let high = job.quality;
  for (let i = 0; i < QUALITY_STEPS && high - low > 0.01; i += 1) {
    const middle = (low + high) / 2;
    const blob = await encoder.encode(middle);
    if (blob.size <= job.maxBytes) {
      best = blob;
      low = middle;
    } else high = middle;
  }
  return best;
}

/** Returns a fitting blob, or the smallest size reached so the next attempt can scale down. */
async function attempt(encoder: Encoder, job: CompressJob): Promise<Blob | number> {
  const first = await encoder.encode(job.quality);
  if (first.size <= job.maxBytes) return first;
  // PNG is lossless: only dimensions can shrink it.
  if (encoder.type === 'image/png') return first.size;
  const floor = await encoder.encode(job.minQuality);
  return floor.size <= job.maxBytes ? bestQuality(encoder, job, floor) : floor.size;
}

/** @throws {ImagePrepError} `cannot-reach-size`. */
export async function compressToLimit(job: CompressJob): Promise<Compressed> {
  let size = job.size;
  for (let i = 0; i < SIZE_ATTEMPTS && job.maxBytes > 0; i += 1) {
    const outcome = await job.withEncoder(size, (encoder) => attempt(encoder, job));
    if (typeof outcome !== 'number') return { blob: outcome, ...size };
    if (size.width === 1 && size.height === 1) break;
    // Bytes grow roughly with area; the margin and bounds avoid creeping or overshooting.
    const estimate = Math.sqrt(job.maxBytes / outcome) * 0.95;
    size = scaleSize(size, Math.min(0.9, Math.max(0.25, estimate)));
  }
  throw new ImagePrepError(
    'cannot-reach-size',
    `The image cannot be reduced to ${job.maxBytes} bytes.`,
  );
}
