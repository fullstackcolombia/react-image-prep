/**
 * Minimal fake of Image and canvas. It records calls and returns configured sizes and pixels; it
 * decodes and encodes nothing, so passing tests say nothing about real browser output.
 */
import { vi } from 'vitest';

export const fake = {
  width: 40,
  height: 30,
  /** Alpha of every pixel reported by any canvas after drawing. */
  alpha: 255,
  /** Simulates iOS running out of memory: large canvases read back as zeros. */
  blankResult: false,
  failLoad: (() => false) as (blob: Blob) => boolean,
  stallLoad: false,
  blobSize: (width: number, height: number, type: string, quality: number): number =>
    Math.ceil(width * height * (type === 'image/png' ? 1 : quality)),
  encodable: ['image/jpeg', 'image/png', 'image/webp'],
  canvases: [] as FakeCanvas[],
  transforms: [] as number[][],
  fills: [] as string[],
  decoded: [] as Blob[],
  revoked: 0,
  decodeCalls: 0,
};

const defaults = { ...fake };

class FakeCanvas {
  width = 0;
  height = 0;
  drawn = false;
  blank = false;
  private sentinel = false;

  getContext() {
    return {
      fillStyle: '',
      globalCompositeOperation: 'source-over',
      fillRect: (_x: number, _y: number, width: number) => {
        if (width === 1) this.sentinel = true;
        else fake.fills.push(`${this.width}x${this.height}`);
      },
      clearRect: () => (this.sentinel = false),
      setTransform: (...matrix: number[]) => void fake.transforms.push(matrix),
      drawImage: (source: unknown) => {
        this.drawn = true;
        this.blank =
          source instanceof FakeCanvas ? source.blank : fake.blankResult && this.width > 32;
      },
      getImageData: (_x: number, _y: number, width: number, height: number) => {
        const data = new Uint8ClampedArray(width * height * 4);
        if (this.sentinel) data.fill(255);
        else if (this.drawn && !this.blank) data.fill(fake.alpha);
        return { data };
      },
    };
  }

  toBlob(callback: (blob: Blob) => void, type: string, quality: number) {
    const real = fake.encodable.includes(type) ? type : 'image/png';
    const size = fake.blobSize(this.width, this.height, real, quality);
    callback(new Blob([new Uint8Array(size)], { type: real }));
  }
}

class FakeImage {
  onload: (() => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  naturalWidth = 0;
  naturalHeight = 0;

  decode() {
    fake.decodeCalls += 1;
    return Promise.resolve();
  }

  set src(url: string) {
    const blob = blobs.get(url);
    if (!blob || fake.stallLoad) return;
    fake.decoded.push(blob);
    queueMicrotask(() => {
      if (fake.failLoad(blob)) return this.onerror?.(new Error('decode'));
      this.naturalWidth = fake.width;
      this.naturalHeight = fake.height;
      this.onload?.();
    });
  }
}

const blobs = new Map<string, Blob>();

export function installDom(): void {
  Object.assign(fake, defaults, { canvases: [], transforms: [], fills: [], decoded: [] });
  blobs.clear();
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('document', {
    createElement: () => {
      const canvas = new FakeCanvas();
      fake.canvases.push(canvas);
      return canvas;
    },
  });
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    const url = `blob:fake/${blobs.size}`;
    blobs.set(url, blob as Blob);
    return url;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => void (fake.revoked += 1));
}
