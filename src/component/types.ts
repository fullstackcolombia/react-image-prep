/** Public types of `useImagePrep` and `<ImagePrep>` (IP-07 to IP-09). */
import type { CSSProperties, Ref } from 'react';
import type { ImagePrepError } from '../core/errors';
import type { PreparedImage, PrepareOptions } from '../core/types';
import type { Labels, Locale } from './labels';

export interface ImageItem {
  id: string;
  source: File;
  status: 'queued' | 'processing' | 'ready' | 'error';
  result?: PreparedImage;
  error?: ImagePrepError;
}

export interface UseImagePrepOptions {
  /** Passed to `prepareImage`; a change only affects images not yet processed. */
  options?: PrepareOptions;
  maxFiles?: number;
  /** Size limit of the original file, in bytes. */
  maxInputBytes?: number;
  /** Controlled list. */
  value?: ImageItem[];
  /** Initial list when uncontrolled. */
  defaultValue?: ImageItem[];
  onChange?: (items: ImageItem[]) => void;
  /** Called for rejected files and for failed processing. */
  onError?: (error: ImagePrepError, file: File) => void;
}

export interface UseImagePrepResult {
  items: ImageItem[];
  /** Prepared files of the `ready` items, in list order. */
  files: File[];
  isProcessing: boolean;
  add(files: Iterable<File>): void;
  remove(id: string): void;
  retry(id: string): void;
  move(id: string, toIndex: number): void;
  clear(): void;
}

export interface ImagePrepHandle {
  /** Opens the file dialog; does nothing when disabled or read only. */
  open(): void;
  /**
   * Empties the list. Being programmatic it works even when disabled or read only, which block
   * user interaction, not the host application.
   */
  clear(): void;
  /** Prepared files, in list order. */
  getFiles(): File[];
}

export interface ImagePrepProps extends UseImagePrepOptions {
  /**
   * Submits the prepared files under this name in the surrounding `<form>`. Native submission is
   * blocked while images are pending; failed images are left out and do not block it.
   */
  name?: string;
  /** Accept several images (default). When false a new image replaces the current one. */
  multiple?: boolean;
  /** Asks mobile browsers to open the camera. */
  capture?: 'user' | 'environment';
  disabled?: boolean;
  readOnly?: boolean;
  theme?: 'light' | 'dark' | 'auto';
  locale?: Locale;
  labels?: Partial<Labels>;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<ImagePrepHandle>;
}
