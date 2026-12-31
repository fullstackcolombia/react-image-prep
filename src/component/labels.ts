/**
 * Every visible or announced text, in English and Spanish (IP-08, IP-09). Keys are flat so that
 * `Partial<Labels>` can override any single one. `{name}` and `{max}` are replaced at render time.
 */
import type { ImagePrepErrorCode } from '../core/errors';

export type Locale = 'en' | 'es';

const en = {
  choose: 'Choose images',
  chooseOne: 'Choose an image',
  hint: 'or drag them here, or paste with Ctrl+V',
  list: 'Selected images',
  queued: 'Waiting',
  processing: 'Preparing…',
  ready: 'Ready',
  retry: 'Retry',
  remove: 'Remove {name}',
  moveUp: 'Move {name} up',
  moveDown: 'Move {name} down',
  drag: 'Drag to reorder',
  dismiss: 'Dismiss',
  retryItem: 'Retry {name}',
  formField: 'Prepared images',
  formPending: 'Wait until the images are ready.',
  addedOne: '{name} added.',
  addedMany: '{count} images added.',
  readyOne: '{name} ready.',
  readyMany: '{count} images ready.',
  failedOne: '{name}: {error}',
  failedMany: '{count} images failed.',
  removedOne: '{name} removed.',
  removedMany: '{count} images removed.',
  moved: '{name} moved to position {position} of {total}.',
  unsupportedType: 'This file is empty or is not a supported image.',
  heicUnsupported: 'This browser cannot read HEIC photos.',
  decodeFailed: 'The image is damaged and cannot be opened.',
  encodeFailed: 'The image could not be processed.',
  cannotReachSize: 'The image cannot be made small enough.',
  tooManyFiles: 'Maximum number of images: {max}.',
  inputTooLarge: 'The image is too large.',
  animatedRejected: 'Animated images are not allowed.',
  aborted: 'The preparation was cancelled.',
  unsupportedEnvironment: 'Images cannot be prepared here.',
};

export type Labels = typeof en;

const es: Labels = {
  choose: 'Elegir imágenes',
  chooseOne: 'Elegir una imagen',
  hint: 'o arrástrelas aquí, o péguelas con Ctrl+V',
  list: 'Imágenes seleccionadas',
  queued: 'En espera',
  processing: 'Preparando…',
  ready: 'Lista',
  retry: 'Reintentar',
  remove: 'Quitar {name}',
  moveUp: 'Subir {name}',
  moveDown: 'Bajar {name}',
  drag: 'Arrastre para reordenar',
  dismiss: 'Cerrar',
  retryItem: 'Reintentar {name}',
  formField: 'Imágenes preparadas',
  formPending: 'Espere a que las imágenes estén listas.',
  addedOne: 'Se agregó {name}.',
  addedMany: 'Se agregaron {count} imágenes.',
  readyOne: '{name} está lista.',
  readyMany: '{count} imágenes listas.',
  failedOne: '{name}: {error}',
  failedMany: '{count} imágenes con error.',
  removedOne: 'Se quitó {name}.',
  removedMany: 'Se quitaron {count} imágenes.',
  moved: '{name} pasó a la posición {position} de {total}.',
  unsupportedType: 'El archivo está vacío o no es una imagen admitida.',
  heicUnsupported: 'Este navegador no puede leer fotos HEIC.',
  decodeFailed: 'La imagen está dañada y no se puede abrir.',
  encodeFailed: 'No se pudo procesar la imagen.',
  cannotReachSize: 'No es posible reducir la imagen lo suficiente.',
  tooManyFiles: 'Máximo de imágenes: {max}.',
  inputTooLarge: 'La imagen es demasiado grande.',
  animatedRejected: 'No se admiten imágenes animadas.',
  aborted: 'Se canceló la preparación.',
  unsupportedEnvironment: 'Aquí no se pueden preparar imágenes.',
};

const ERROR_KEYS: Record<ImagePrepErrorCode, keyof Labels> = {
  'unsupported-type': 'unsupportedType',
  'heic-unsupported': 'heicUnsupported',
  'decode-failed': 'decodeFailed',
  'encode-failed': 'encodeFailed',
  'cannot-reach-size': 'cannotReachSize',
  'too-many-files': 'tooManyFiles',
  'input-too-large': 'inputTooLarge',
  'animated-rejected': 'animatedRejected',
  aborted: 'aborted',
  'unsupported-environment': 'unsupportedEnvironment',
};

export function resolveLabels(locale: Locale = 'en', overrides?: Partial<Labels>): Labels {
  return { ...(locale === 'es' ? es : en), ...overrides };
}

export function format(label: string, values: Record<string, string | number>): string {
  return label.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match));
}

export const errorText = (labels: Labels, code: ImagePrepErrorCode): string =>
  labels[ERROR_KEYS[code]];
