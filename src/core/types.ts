/** Public types of the preparation engine (IP-06). */
export type OutputType = 'image/jpeg' | 'image/webp' | 'image/png';

export interface PrepareOptions {
  /** Upper bound of the output width, after orientation. Default 2048; never upscales. */
  maxWidth?: number;
  /** Upper bound of the output height, after orientation. Default 2048; never upscales. */
  maxHeight?: number;
  /** Size limit of the output in bytes. No limit by default. */
  maxBytes?: number;
  /** `'auto'` (default) is JPEG, or PNG when the pixels have transparency. */
  type?: OutputType | 'auto';
  /** Starting encoder quality, 0 to 1. Default 0.82. */
  quality?: number;
  /** Lowest quality tried before reducing dimensions. Default 0.5. */
  minQuality?: number;
  /** Colour painted behind transparent pixels when the output is JPEG. Default `#ffffff`. */
  background?: string;
  /** What to do with animated GIF, WebP and PNG files. Default `'keep'`. */
  animated?: 'keep' | 'flatten' | 'reject';
  /** Builds the output name from the original name and the real output MIME type. */
  fileName?: (original: string, type: string) => string;
  /** External decoder used when the browser cannot read a HEIC file. */
  decode?: (file: Blob) => Promise<Blob>;
  signal?: AbortSignal;
}

export interface PreparedImage {
  file: File;
  width: number;
  height: number;
  originalSize: number;
  size: number;
  /** Real MIME type of the output. */
  type: string;
  action: 'reencoded' | 'metadata-stripped' | 'untouched';
}
