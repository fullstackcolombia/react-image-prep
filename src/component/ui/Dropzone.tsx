/** Click target and hidden file input (IP-08). The input is reset so a file can be picked again. */
import type { RefObject } from 'react';
import type { Labels } from '../labels';
import { Icon } from './Icon';

interface DropzoneProps {
  inputRef: RefObject<HTMLInputElement | null>;
  labels: Labels;
  multiple: boolean;
  capture?: 'user' | 'environment';
  disabled: boolean;
  onFiles: (files: File[]) => void;
}

export function Dropzone({ inputRef, labels, multiple, disabled, ...props }: DropzoneProps) {
  return (
    <>
      <button
        type="button"
        className="rip-drop"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        <Icon name="add" />
        <span className="rip-drop-title">{multiple ? labels.choose : labels.chooseOne}</span>
        <span className="rip-drop-hint">{labels.hint}</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept="image/*,.heic,.heif"
        multiple={multiple}
        capture={props.capture}
        disabled={disabled}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = '';
          if (files.length > 0) props.onFiles(files);
        }}
      />
    </>
  );
}
