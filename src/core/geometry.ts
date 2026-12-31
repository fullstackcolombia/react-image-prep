/** Size arithmetic for resizing and orientation (IP-04). Pure, no DOM. */

/** iOS Safari refuses (or silently blanks) canvases above this area. */
export const MAX_CANVAS_AREA = 16_777_216;

export interface Size {
  width: number;
  height: number;
}

/** Orientations 5 to 8 rotate by a quarter turn. */
export const orientSize = ({ width, height }: Size, orientation: number): Size =>
  orientation >= 5 ? { width: height, height: width } : { width, height };

export const scaleSize = ({ width, height }: Size, scale: number): Size => ({
  width: Math.max(1, Math.floor(width * scale + 1e-6)),
  height: Math.max(1, Math.floor(height * scale + 1e-6)),
});

/** Largest size within the limits and the canvas area cap, never upscaling. */
export function fitSize(source: Size, maxWidth: number, maxHeight: number): Size {
  const scale = Math.min(
    1,
    maxWidth / source.width,
    maxHeight / source.height,
    Math.sqrt(MAX_CANVAS_AREA / (source.width * source.height)),
  );
  return scaleSize(source, scale);
}

/**
 * Sizes to draw in order: successive halvings ending exactly at `target`, skipping any canvas that
 * would exceed the area cap. Halving keeps detail that one large reduction would alias away.
 */
export function halvingSteps(source: Size, target: Size): Size[] {
  const steps = [target];
  let { width, height } = target;
  while (width * 2 < source.width && height * 2 < source.height) {
    width *= 2;
    height *= 2;
    if (width * height > MAX_CANVAS_AREA) break;
    steps.unshift({ width, height });
  }
  return steps;
}

export type Matrix = [number, number, number, number, number, number];

/**
 * Canvas transform that draws a `width` x `height` (stored pixels) image upright for an EXIF
 * orientation.
 */
export function orientationMatrix(orientation: number, { width, height }: Size): Matrix {
  const matrices: Record<number, Matrix> = {
    2: [-1, 0, 0, 1, width, 0],
    3: [-1, 0, 0, -1, width, height],
    4: [1, 0, 0, -1, 0, height],
    5: [0, 1, 1, 0, 0, 0],
    6: [0, 1, -1, 0, height, 0],
    7: [0, -1, -1, 0, height, width],
    8: [0, -1, 1, 0, 0, width],
  };
  return matrices[orientation] ?? [1, 0, 0, 1, 0, 0];
}
