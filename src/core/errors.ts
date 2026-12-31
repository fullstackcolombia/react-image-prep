/** Errors raised by the image preparation engine (IP-06). */
export type ImagePrepErrorCode =
  | 'unsupported-type'
  | 'heic-unsupported'
  | 'decode-failed'
  | 'encode-failed'
  | 'cannot-reach-size'
  | 'too-many-files'
  | 'input-too-large'
  | 'animated-rejected'
  | 'aborted'
  | 'unsupported-environment';

/** Every failure raised by the library; branch on `code`, not on the message. */
export class ImagePrepError extends Error {
  readonly code: ImagePrepErrorCode;
  readonly cause?: unknown;

  constructor(code: ImagePrepErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'ImagePrepError';
    this.code = code;
    this.cause = cause;
  }
}
