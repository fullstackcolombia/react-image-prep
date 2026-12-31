import { describe, expect, it } from 'vitest';
import { concat } from '../src/core/bytes';
import { stripMetadata } from '../src/core/strip';
import * as make from './helpers/images';

const latin = (data: Uint8Array | null) => String.fromCharCode(...(data ?? []));
const icc = make.segment(0xe2, make.text('ICC_PROFILE\0\x01\x01profile'));
const adobe = make.segment(0xee, make.text('Adobe\0\x64\0\0\0\0\x02'));

describe('stripMetadata', () => {
  it('removes JPEG metadata and keeps ICC, Adobe and image data byte for byte', () => {
    const dirty = make.jpeg({
      extra: [
        make.exifSegment(6),
        make.segment(0xe1, make.text('http://ns.adobe.com/xap/1.0/\0<xmp GPS/>')),
        make.segment(0xed, make.text('Photoshop 3.0\0IPTC')),
        make.segment(0xfe, make.text('comment')),
        make.segment(0xe2, make.text('MPF\0data')),
        icc,
        adobe,
      ],
      trailer: make.jpeg({ extra: [make.exifSegment(1)] }),
    });
    expect(stripMetadata(dirty, 'image/jpeg')).toEqual(make.jpeg({ extra: [icc, adobe] }));
  });

  it('drops the JFIF thumbnail', () => {
    const header = 'JFIF\0\x01\x02\0\0\x48\0\x48';
    const withThumb = make.segment(0xe0, make.text(`${header}\x01\x01abc`));
    const clean = make.segment(0xe0, make.text(`${header}\0\0`));
    expect(stripMetadata(make.jpeg({ extra: [withThumb] }), 'image/jpeg')).toEqual(
      make.jpeg({ extra: [clean] }),
    );
  });

  it('removes PNG text, time and EXIF chunks and keeps the profile', () => {
    const profile = make.pngChunk('iCCP', make.text('profile'));
    const dirty = concat([
      make.png([
        profile,
        make.pngChunk('eXIf', make.tiff(1)),
        make.pngChunk('tEXt', make.text('k\0GPS')),
        make.pngChunk('iTXt', make.text('XML:com.adobe.xmp')),
        make.pngChunk('tIME', make.bytes(1)),
      ]),
      make.text('GPS trailer'),
    ]);
    expect(stripMetadata(dirty, 'image/png')).toEqual(make.png([profile]));
  });

  it('removes WebP EXIF and XMP, fixes the RIFF size and the VP8X flags', () => {
    const profile = make.webpChunk('ICCP', make.text('icc'));
    const image = make.webpChunk('VP8L', make.bytes(0x2f, 1, 2, 3, 4));
    const dirty = make.webp([
      make.vp8x(0x2c),
      profile,
      image,
      make.webpChunk('EXIF', make.tiff(6)),
      make.webpChunk('XMP ', make.text('GPS')),
    ]);
    const clean = stripMetadata(dirty, 'image/webp');
    expect(clean).toEqual(make.webp([make.vp8x(0x20), profile, image]));
    expect(latin(clean)).not.toContain('GPS');
  });

  it('returns null instead of rewriting damaged or unsupported files', () => {
    const jpeg = make.jpeg({ extra: [make.exifSegment(1)] });
    expect(stripMetadata(jpeg.slice(0, 20), 'image/jpeg')).toBeNull();
    expect(stripMetadata(make.png().slice(0, -4), 'image/png')).toBeNull();
    const webp = make.webp([make.vp8x(0), make.webpChunk('VP8 ', make.bytes(1, 2, 3, 4))]);
    expect(stripMetadata(webp.slice(0, -2), 'image/webp')).toBeNull();
    expect(stripMetadata(make.gif(2).slice(0, -8), 'image/gif')).toBeNull();
  });
});
