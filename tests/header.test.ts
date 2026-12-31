import { describe, expect, it } from 'vitest';
import { readHeader } from '../src/core/header';
import * as make from './helpers/images';

describe('readHeader', () => {
  it('reads type, size and orientation of a JPEG', () => {
    const header = readHeader(make.jpeg({ extra: [make.exifSegment(6)] }));
    expect(header).toMatchObject({ type: 'image/jpeg', width: 40, height: 30, orientation: 6 });
  });

  it('reads orientation from PNG eXIf and WebP EXIF', () => {
    expect(readHeader(make.png([make.pngChunk('eXIf', make.tiff(3))])).orientation).toBe(3);
    const webp = make.webp([make.vp8x(0x08), make.webpChunk('EXIF', make.tiff(8))]);
    expect(readHeader(webp)).toMatchObject({ width: 40, height: 30, orientation: 8 });
  });

  it('detects animation in GIF, WebP and APNG', () => {
    expect(readHeader(make.gif(1)).animated).toBe(false);
    expect(readHeader(make.gif(2)).animated).toBe(true);
    expect(readHeader(make.webp([make.vp8x(0x02)])).animated).toBe(true);
    const actl = make.pngChunk('acTL', make.bytes(0, 0, 0, 2, 0, 0, 0, 0));
    expect(readHeader(make.png([actl])).animated).toBe(true);
    expect(readHeader(make.png()).animated).toBe(false);
  });

  it('tells HEIC, AVIF, SVG and unknown data apart', () => {
    expect(readHeader(make.ftyp('heic', 'mif1')).type).toBe('image/heic');
    expect(readHeader(make.ftyp('mif1', 'heic')).type).toBe('image/heic');
    expect(readHeader(make.ftyp('mif1', 'avif')).type).toBe('image/avif');
    expect(readHeader(make.ftyp('isom', 'mp41')).type).toBeNull();
    const svg = make.text('<?xml version="1.0"?>\n<!-- x -->\n<svg xmlns="x"/>');
    expect(readHeader(svg).type).toBe('image/svg+xml');
    expect(readHeader(make.text('<html></html>')).type).toBeNull();
    expect(readHeader(make.bytes()).type).toBeNull();
  });

  it('survives every truncation and false lengths', () => {
    const files = [
      make.jpeg({ extra: [make.exifSegment(6)] }),
      make.png([make.pngChunk('eXIf', make.tiff(3))]),
      make.webp([make.vp8x(0x08), make.webpChunk('EXIF', make.tiff(8))]),
      make.gif(2),
      make.ftyp('heic', 'mif1'),
    ];
    for (const file of files) {
      for (let length = 0; length <= file.length; length += 1) {
        expect(() => readHeader(file.slice(0, length))).not.toThrow();
      }
      const liar = file.slice();
      liar.fill(0xff, 8, 24);
      expect(() => readHeader(liar)).not.toThrow();
    }
    expect(() => readHeader(make.bytes(0xff, 0xd8, 0xff, 0xe1, 0, 0))).not.toThrow();
  });
});
