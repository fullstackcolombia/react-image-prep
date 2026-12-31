/** Root component: composes the queue, selection, list and form field (IP-08 to IP-11). */
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { useFileDrop } from './hooks/useFileDrop';
import { readyFiles, useImageQueue } from './hooks/useImagePrep';
import { useRowActions } from './hooks/useRowActions';
import type { Rejection } from './hooks/queue';
import { resolveLabels } from './labels';
import type { ImagePrepHandle, ImagePrepProps } from './types';
import { Dropzone } from './ui/Dropzone';
import { FormField } from './ui/FormField';
import { ItemRow } from './ui/ItemRow';
import { Notices } from './ui/Notices';

// `forwardRef` keeps `ref` working on React 18.
export const ImagePrep = forwardRef<ImagePrepHandle, Omit<ImagePrepProps, 'ref'>>(
  function ImagePrep(props, ref) {
    const { multiple = true, disabled = false, readOnly = false, locale = 'en' } = props;
    const locked = disabled || readOnly;
    const labels = resolveLabels(locale, props.labels);
    const [rejected, setRejected] = useState<Rejection[]>([]);
    const queue = useImageQueue(props, { replace: !multiple, onReject: setRejected });
    const { items, itemsRef, add, clear } = queue;
    const inputRef = useRef<HTMLInputElement>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const drop = useFileDrop(locked, add);
    const rows = useRowActions(rootRef, queue, labels);
    const reset = () => {
      setRejected([]);
      clear();
    };

    useImperativeHandle(
      ref,
      () => ({
        open: () => inputRef.current?.click(),
        clear: () => {
          setRejected([]);
          clear();
        },
        getFiles: () => readyFiles(itemsRef.current),
      }),
      [clear, itemsRef],
    );

    const classes = [
      'rip-root',
      `rip-theme-${props.theme ?? 'auto'}`,
      drop.dragging && 'rip-dragging',
      disabled && 'rip-disabled',
      props.className,
    ];
    return (
      <div
        ref={rootRef}
        className={classes.filter(Boolean).join(' ')}
        style={props.style}
        tabIndex={-1}
        lang={locale}
        {...drop.handlers}
      >
        {!readOnly && (
          <Dropzone
            inputRef={inputRef}
            labels={labels}
            multiple={multiple}
            capture={props.capture}
            disabled={disabled}
            onFiles={add}
          />
        )}
        {props.name !== undefined && (
          <FormField
            name={props.name}
            files={queue.files}
            pending={queue.isProcessing}
            disabled={disabled}
            label={labels.formField}
            pendingMessage={labels.formPending}
            onReset={reset}
          />
        )}
        <Notices
          rejected={rejected}
          labels={labels}
          maxFiles={multiple ? (props.maxFiles ?? Infinity) : 1}
          onDismiss={() => setRejected([])}
        />
        {items.length > 0 && (
          <ul className="rip-list" aria-label={labels.list}>
            {items.map((item, index) => (
              <ItemRow
                key={item.id}
                item={item}
                index={index}
                count={items.length}
                labels={labels}
                locale={locale}
                dragged={rows.draggedId === item.id}
                disabled={disabled}
                readOnly={readOnly}
                actions={rows.actions}
              />
            ))}
          </ul>
        )}
        <div ref={rows.regionRef} className="rip-sr" role="status" aria-live="polite" />
      </div>
    );
  },
);
