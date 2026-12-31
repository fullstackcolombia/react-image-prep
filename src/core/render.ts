/**
 * Draws the decoded image at a given size, upright, and verifies the result (IP-04).
 *
 * Out of memory, iOS does not throw: the canvas stays transparent black. A completely zero render
 * is an `encode-failed` when a tiny direct reduction of the source has visible pixels, and a
 * `decode-failed` when the source yields none although its format cannot be transparent. Black or
 * transparent images pass. A sentinel pixel also catches canvases that ignore every operation.
 */
import { createSurface, releaseCanvas, samplePixels, type Surface } from './canvas';
import { ImagePrepError } from './errors';
import { halvingSteps, orientationMatrix, orientSize, type Size } from './geometry';
import type { Source } from './source';

const outOfMemory = () =>
  new ImagePrepError('encode-failed', 'The browser could not draw the image (out of memory?).');

function assertAlive({ context }: Surface): void {
  context.fillStyle = '#ff0000';
  context.fillRect(0, 0, 1, 1);
  if (context.getImageData(0, 0, 1, 1).data[3] === 0) throw outOfMemory();
  context.clearRect(0, 0, 1, 1);
}

function assertDrawn(source: Source, result: Surface): void {
  if (samplePixels(result.canvas).some((value) => value !== 0)) return;
  if (samplePixels(source.image).some((value, i) => i % 4 === 3 && value >= 16)) {
    throw outOfMemory();
  }
  if (source.header.type === 'image/jpeg') {
    throw new ImagePrepError('decode-failed', 'The image could not be decoded.');
  }
}

/** Draws `image` into a new surface; `stored` is the drawn size before orientation. */
function draw(image: CanvasImageSource, stored: Size, orientation: number): Surface {
  const surface = createSurface(orientSize(stored, orientation));
  try {
    assertAlive(surface);
    surface.context.setTransform(...orientationMatrix(orientation, stored));
    surface.context.drawImage(image, 0, 0, stored.width, stored.height);
    surface.context.setTransform(1, 0, 0, 1, 0, 0);
    return surface;
  } catch (error) {
    releaseCanvas(surface.canvas);
    throw error;
  }
}

/**
 * @param target Output size, already oriented.
 * @returns A surface the caller must release.
 */
export function renderImage(source: Source, target: Size): Surface {
  const { image, orientation } = source;
  const natural = { width: image.naturalWidth, height: image.naturalHeight };
  const steps = halvingSteps(natural, orientSize(target, orientation));
  let current: Surface | null = null;
  try {
    for (const [index, step] of steps.entries()) {
      const turn = index === steps.length - 1 ? orientation : 1;
      const next: Surface = draw(current?.canvas ?? image, step, turn);
      if (current) releaseCanvas(current.canvas);
      current = next;
    }
    const result = current as Surface;
    assertDrawn(source, result);
    return result;
  } catch (error) {
    if (current) releaseCanvas(current.canvas);
    throw error;
  }
}
