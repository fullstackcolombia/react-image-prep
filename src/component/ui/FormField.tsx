/**
 * File input that carries the prepared images in a native `<form>` (IP-10).
 *
 * While images are pending it is left empty and made invalid: validation blocks the submission and,
 * if the form skips validation (`noValidate`, `form.submit()`), no partial set is ever sent.
 * Failed images are not sent and do not block: they are already shown as errors.
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useLatest } from '../hooks/useLatest';

interface FormFieldProps {
  name: string;
  files: File[];
  pending: boolean;
  disabled: boolean;
  label: string;
  pendingMessage: string;
  onReset: () => void;
}

export function FormField({ name, files, pending, disabled, label, ...props }: FormFieldProps) {
  const { pendingMessage, onReset } = props;
  const ref = useRef<HTMLInputElement>(null);

  const sync = useCallback(() => {
    const input = ref.current;
    if (!input || typeof DataTransfer === 'undefined') return;
    const transfer = new DataTransfer();
    if (!pending) files.forEach((file) => transfer.items.add(file));
    input.files = transfer.files;
    input.setCustomValidity(pending ? pendingMessage : '');
  }, [files, pending, pendingMessage]);

  useLayoutEffect(sync, [sync]);

  const latest = useLatest({ sync, onReset });
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    let timer: ReturnType<typeof setTimeout>;
    // Deferred: a later listener may still cancel the reset, which also empties the input.
    const handle = (event: Event) => {
      timer = setTimeout(() => {
        if (!event.defaultPrevented) latest.current.onReset();
        latest.current.sync();
      });
    };
    form.addEventListener('reset', handle);
    return () => {
      clearTimeout(timer);
      form.removeEventListener('reset', handle);
    };
  }, [latest]);

  return (
    <input
      ref={ref}
      type="file"
      multiple
      name={name}
      disabled={disabled}
      tabIndex={-1}
      aria-label={label}
      className="rip-form-input"
    />
  );
}
