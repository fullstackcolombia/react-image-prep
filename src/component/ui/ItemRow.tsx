/** One image of the list: thumbnail, name, sizes, status and actions (IP-09). */
import type { PointerEvent } from 'react';
import { errorText, format, type Labels, type Locale } from '../labels';
import type { ImageItem } from '../types';
import { formatBytes } from './format';
import { Icon } from './Icon';
import { Thumbnail } from './Thumbnail';

export interface RowActions {
  remove: (id: string) => void;
  retry: (id: string) => void;
  move: (id: string, toIndex: number) => void;
  drag: (id: string, event: PointerEvent<HTMLElement>) => void;
}

interface ItemRowProps {
  item: ImageItem;
  index: number;
  count: number;
  labels: Labels;
  locale: Locale;
  dragged: boolean;
  disabled: boolean;
  readOnly: boolean;
  actions: RowActions;
}

/** The original is only decoded for failed items, to spare memory while the queue runs. */
const preview = ({ result, status, source }: ImageItem): Blob | null =>
  result?.file ?? (status === 'error' ? source : null);

export function ItemRow({ item, index, count, labels, locale, actions, ...state }: ItemRowProps) {
  const { id, source, status, result, error } = item;
  const name = result?.file.name ?? source.name;
  const button = (label: string, icon: 'close' | 'up' | 'down', run: () => void, off = false) => (
    <button
      type="button"
      className="rip-button"
      data-rip-action={icon}
      aria-label={format(label, { name })}
      title={format(label, { name })}
      disabled={state.disabled || off}
      onClick={run}
    >
      <Icon name={icon} />
    </button>
  );

  return (
    <li
      className={`rip-item rip-item-${status}${state.dragged ? ' rip-item-dragged' : ''}`}
      data-rip-id={id}
    >
      {!state.readOnly && count > 1 && (
        <span
          className="rip-grip"
          title={labels.drag}
          aria-hidden="true"
          onPointerDown={(event) => !state.disabled && actions.drag(id, event)}
        >
          <Icon name="grip" />
        </span>
      )}
      <Thumbnail blob={preview(item)} />
      <div className="rip-info">
        <span className="rip-name" title={name}>
          {name}
        </span>
        <span className="rip-meta">
          {formatBytes(source.size, locale)}
          {result && ` → ${formatBytes(result.size, locale)}`}
        </span>
        <span className="rip-status">
          {status === 'error' ? error && errorText(labels, error.code) : labels[status]}
        </span>
      </div>
      {!state.readOnly && (
        <div className="rip-actions">
          {status === 'error' && error?.code !== 'unsupported-type' && (
            <button
              type="button"
              className="rip-button rip-retry"
              aria-label={format(labels.retryItem, { name })}
              disabled={state.disabled}
              onClick={() => actions.retry(id)}
            >
              {labels.retry}
            </button>
          )}
          {count > 1 && (
            <>
              {button(labels.moveUp, 'up', () => actions.move(id, index - 1), index === 0)}
              {button(
                labels.moveDown,
                'down',
                () => actions.move(id, index + 1),
                index === count - 1,
              )}
            </>
          )}
          {button(labels.remove, 'close', () => actions.remove(id))}
        </div>
      )}
    </li>
  );
}
