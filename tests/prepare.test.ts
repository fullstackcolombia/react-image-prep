/** Engine wiring against fake Image/canvas; real decoding is verified in a browser. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ImagePrepError, prepareImage, type PrepareOptions } from '../src';
import { MAX_CANVAS_AREA, fitSize, halvingSteps } from '../src/core/geometry';
import { fake, installDom } from './helpers/dom';
import * as make from './helpers/images';

const file = (data: Uint8Array<ArrayBuffer>, name = 'photo.jpg') => new File([data], name);
const photo = (orientation = 1) =>
  file(make.jpeg({ extra: [make.exifSegment(orientation)], trailer: make.text('GPS') }));

const failure = async (input: Blob, options?: PrepareOptions) => {
  const error = await prepareImage(input, options).then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ImagePrepError);
  return (error as ImagePrepError).code;
};

beforeEach(installDom);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('geometry', () => {
  it('never upscales and respects the canvas area cap', () => {
    expect(fitSize({ width: 100, height: 50 }, 2048, 2048)).toEqual({ width: 100, height: 50 });
    const huge = fitSize({ width: 8064, height: 6048 }, Infinity, Infinity);
    expect(huge.width * huge.height).toBeLessThanOrEqual(MAX_CANVAS_AREA);
    expect(halvingSteps({ width: 8000, height: 6000 }, { width: 1000, height: 750 })).toEqual([
      { width: 4000, height: 3000 },
      { width: 2000, height: 1500 },
      { width: 1000, height: 750 },
    ]);
  });
});

describe('prepareImage', () => {
  it('returns the stripped original when re-encoding is heavier', async () => {
    fake.blobSize = () => 10_000;
    const result = await prepareImage(photo());
    expect(result.action).toBe('metadata-stripped');
    expect(await result.file.text()).not.toContain('GPS');
    expect(result).toMatchObject({ width: 40, height: 30, type: 'image/jpeg' });
    expect(fake.canvases.every((canvas) => canvas.width === 0)).toBe(true);
  });

  it('decodes without EXIF and rotates once itself', async () => {
    const result = await prepareImage(photo(6));
    expect(result).toMatchObject({ width: 30, height: 40, action: 'reencoded' });
    expect(await fake.decoded[0]?.text()).not.toContain('Exif');
    expect(fake.transforms).toContainEqual([0, 1, -1, 0, 30, 0]);
    expect(fake.revoked).toBe(1);
  });

  it('lowers quality until the limit is met', async () => {
    const result = await prepareImage(photo(6), { maxBytes: 800 });
    expect(result.size).toBeLessThanOrEqual(800);
    expect(result).toMatchObject({ width: 30, height: 40 });
  });

  it('shrinks dimensions when quality is not enough, also for PNG', async () => {
    for (const type of ['image/jpeg', 'image/png'] as const) {
      const result = await prepareImage(photo(6), { maxBytes: 300, type });
      expect(result.size).toBeLessThanOrEqual(300);
      expect(result.width).toBeLessThan(30);
    }
  });

  it('fails when the limit cannot be met', async () => {
    fake.blobSize = () => 5000;
    expect(await failure(photo(), { maxBytes: 10 })).toBe('cannot-reach-size');
    expect(await failure(photo(), { maxBytes: -1 })).toBe('cannot-reach-size');
    expect(await failure(photo(), { maxBytes: NaN })).toBe('cannot-reach-size');
  });

  it('falls back when WebP cannot be encoded, matching name and content', async () => {
    fake.encodable = ['image/jpeg', 'image/png'];
    fake.width = 4000;
    const opaque = await prepareImage(photo(), { type: 'image/webp' });
    expect([opaque.type, opaque.file.type, opaque.file.name]).toEqual([
      'image/jpeg',
      'image/jpeg',
      'photo.jpg',
    ]);
    fake.alpha = 100;
    const clear = await prepareImage(file(make.png()), { type: 'image/webp' });
    expect([clear.type, clear.file.name]).toEqual(['image/png', 'photo.png']);
  });

  it('picks PNG only for real transparency and fills the background for JPEG', async () => {
    fake.width = 4000;
    expect((await prepareImage(file(make.png()))).type).toBe('image/jpeg');
    fake.alpha = 0;
    expect((await prepareImage(file(make.png()))).type).toBe('image/png');
    fake.fills.length = 0;
    await prepareImage(file(make.png()), { type: 'image/jpeg' });
    expect(fake.fills).toHaveLength(1);
  });

  it('reports a canvas that silently stayed blank', async () => {
    fake.width = 400;
    fake.blankResult = true;
    expect(await failure(photo())).toBe('encode-failed');
    expect(fake.canvases.every((canvas) => canvas.width === 0)).toBe(true);
  });

  it('keeps, flattens or rejects animated files', async () => {
    const animated = file(make.gif(2), 'a.gif');
    const kept = await prepareImage(animated);
    expect(kept).toMatchObject({ action: 'untouched', size: animated.size, type: 'image/gif' });
    expect(await failure(animated, { maxBytes: 5 })).toBe('cannot-reach-size');
    expect(await failure(animated, { animated: 'reject' })).toBe('animated-rejected');
    expect((await prepareImage(animated, { animated: 'flatten' })).action).toBe('reencoded');
  });

  it('never returns an animated original when flattening', async () => {
    fake.blobSize = () => 10_000;
    const animated = file(make.webp([make.vp8x(0x02)]), 'a.webp');
    const result = await prepareImage(animated, { animated: 'flatten', type: 'image/webp' });
    expect(result.action).toBe('reencoded');
  });

  it('refuses SVG, unknown data, huge images and a missing DOM', async () => {
    expect(await failure(file(make.text('<svg/>')))).toBe('unsupported-type');
    expect(await failure(file(make.bytes()))).toBe('unsupported-type');
    expect(await failure(file(make.png([], 100_000, 100_000)))).toBe('input-too-large');
    vi.stubGlobal('document', undefined);
    expect(await failure(photo())).toBe('unsupported-environment');
  });

  it('handles HEIC with and without an external decoder', async () => {
    const heic = file(make.ftyp('heic', 'mif1'), 'shot.HEIC');
    fake.failLoad = (blob) => blob.type === 'image/heic';
    expect(await failure(heic)).toBe('heic-unsupported');
    const decode = async () => new Blob([make.jpeg({ extra: [make.exifSegment(6)] })]);
    const result = await prepareImage(heic, { decode });
    expect(result).toMatchObject({ width: 30, height: 40, type: 'image/jpeg' });
    expect(result.file.name).toBe('shot.jpg');
    const broken = async () => Promise.reject(new Error('no'));
    expect(await failure(heic, { decode: broken })).toBe('decode-failed');
  });

  it('wraps decode failures and custom name errors', async () => {
    const fileName = () => {
      throw new Error('boom');
    };
    expect(await failure(photo(), { fileName })).toBe('encode-failed');
    expect((await prepareImage(photo(), { fileName: () => 'x.jpg' })).file.name).toBe('x.jpg');
    fake.failLoad = () => true;
    expect(await failure(photo())).toBe('decode-failed');
  });

  it('aborts before and during decoding, releasing the object URL', async () => {
    expect(await failure(photo(), { signal: AbortSignal.abort() })).toBe('aborted');
    fake.stallLoad = true;
    const controller = new AbortController();
    const pending = failure(photo(), { signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    expect(await pending).toBe('aborted');
    expect(fake.revoked).toBe(1);
  });
});
