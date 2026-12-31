/** Regressions found while testing the engine in Chrome with real files (IP-03 to IP-06). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prepareImage } from '../src';
import { concat, crc32 } from '../src/core/bytes';
import { readHeader } from '../src/core/header';
import { stripMetadata } from '../src/core/strip';
import { fake, installDom } from './helpers/dom';
import * as make from './helpers/images';

const file = (data: Uint8Array<ArrayBuffer>, name = 'a') => new File([data], name);
const extension = (label: number, data: string) =>
  concat([make.bytes(0x21, label, data.length), make.text(data), make.bytes(0)]);
const application = (id: string) =>
  concat([make.bytes(0x21, 0xff, 11), make.text(id), make.bytes(3, 1, 0, 0, 0)]);

/** Inserts blocks right after the global colour table. */
const withBlocks = (gif: Uint8Array<ArrayBuffer>, ...blocks: Uint8Array[]) =>
  concat([gif.subarray(0, 19), ...blocks, gif.subarray(19)]);

beforeEach(installDom);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('A1: kept animations lose their metadata only', () => {
  const loop = application('NETSCAPE2.0');
  const dirty = withBlocks(
    make.gif(2),
    loop,
    extension(0xfe, 'GPS comment'),
    extension(0x01, 'GPS text'),
    application('XMP DataXMP'),
  );

  it('removes GIF comment, text and foreign application blocks', () => {
    const trailing = concat([dirty, make.text('GPS')]);
    expect(stripMetadata(trailing, 'image/gif')).toEqual(withBlocks(make.gif(2), loop));
  });

  it('reports what happened and compares maxBytes with the clean file', async () => {
    const clean = withBlocks(make.gif(2), loop);
    const result = await prepareImage(file(dirty), { maxBytes: clean.length });
    expect(result).toMatchObject({ action: 'metadata-stripped', size: clean.length });
    expect((await prepareImage(file(clean))).action).toBe('untouched');
  });

  it('cleans animated WebP and APNG and refuses damaged files', async () => {
    const webp = make.webp([make.vp8x(0x0a), make.webpChunk('EXIF', make.tiff(1))]);
    const actl = make.pngChunk('acTL', make.bytes(0, 0, 0, 2, 0, 0, 0, 0));
    const png = make.png([actl, make.pngChunk('tEXt', make.text('GPS'))]);
    for (const data of [webp, png]) {
      const result = await prepareImage(file(data));
      expect(result.action).toBe('metadata-stripped');
      expect(await result.file.text()).not.toContain('GPS');
    }
    await expect(prepareImage(file(dirty.slice(0, -8)))).rejects.toMatchObject({
      code: 'decode-failed',
    });
  });
});

describe('A2: tagged non-JPEG files are left to the browser', () => {
  it('decodes the original, does not rotate and does not pass it through', async () => {
    fake.blobSize = () => 10_000;
    const webp = make.webp([make.vp8x(0x08), make.webpChunk('EXIF', make.tiff(6))]);
    const result = await prepareImage(file(webp));
    expect(result).toMatchObject({ action: 'reencoded', width: 40, height: 30 });
    expect(await fake.decoded[0]?.text()).toContain('EXIF');
    expect(fake.transforms).not.toContainEqual([0, 1, -1, 0, 30, 0]);
  });
});

describe('A3: truncated JPEG', () => {
  const half = () => file(make.jpeg().slice(0, -4));

  it('waits for decode() and never passes the truncated original through', async () => {
    fake.blobSize = () => 10_000;
    expect((await prepareImage(half())).action).toBe('reencoded');
    expect(fake.decodeCalls).toBe(1);
  });

  it('is a decode failure when the browser yields no pixels', async () => {
    fake.alpha = 0;
    await expect(prepareImage(half())).rejects.toMatchObject({ code: 'decode-failed' });
  });
});

describe("A4: 'auto' keeps a smaller original", () => {
  it('returns the clean PNG unless another type was asked for', async () => {
    fake.blobSize = () => 40_000;
    const auto = await prepareImage(file(make.png([], 40, 30), 's.png'));
    expect(auto).toMatchObject({ action: 'metadata-stripped', type: 'image/png' });
    expect(auto.file.name).toBe('s.png');
    const asked = await prepareImage(file(make.png()), { type: 'image/jpeg' });
    expect(asked).toMatchObject({ action: 'reencoded', type: 'image/jpeg' });
  });
});

describe('A5: external decoder', () => {
  it("reports 'reencoded' even when its clean output is used", async () => {
    fake.blobSize = () => 10_000;
    fake.failLoad = (blob) => blob.type === 'image/heic';
    const decode = async () => new Blob([make.jpeg()]);
    const result = await prepareImage(file(make.ftyp('heic', 'mif1')), { decode });
    expect(result.action).toBe('reencoded');
    expect(result.size).toBeLessThan(10_000);
  });
});

describe('PNG orientation survives the cleaning', () => {
  const actl = make.pngChunk('acTL', make.bytes(0, 0, 0, 2, 0, 0, 0, 0));

  it('keeps only the orientation of a tagged APNG, with a valid checksum', async () => {
    const png = make.png([actl, make.pngChunk('eXIf', make.tiff(6))], 40, 20);
    const result = await prepareImage(file(png));
    const clean = new Uint8Array(await result.file.arrayBuffer());
    expect(result).toMatchObject({ action: 'metadata-stripped', width: 20, height: 40 });
    expect(await result.file.text()).not.toContain('GPS');
    expect(readHeader(clean).orientation).toBe(6);
    const at = String.fromCharCode(...clean).indexOf('eXIf');
    const crc = new DataView(clean.buffer).getUint32(at + 30);
    expect(crc).toBe(crc32(clean.subarray(at, at + 30)));
    expect(stripMetadata(clean, 'image/png')).toEqual(clean);
  });

  it('drops the tag when browsers would ignore it', () => {
    expect(stripMetadata(make.png([make.pngChunk('eXIf', make.tiff(1))]), 'image/png')).toEqual(
      make.png(),
    );
  });
});
