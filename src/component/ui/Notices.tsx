/** Files that were refused before entering the list (IP-08). */
import { errorText, format, type Labels } from '../labels';
import type { Rejection } from '../hooks/queue';
import { Icon } from './Icon';

interface NoticesProps {
  rejected: Rejection[];
  labels: Labels;
  maxFiles: number;
  onDismiss: () => void;
}

export function Notices({ rejected, labels, maxFiles, onDismiss }: NoticesProps) {
  if (rejected.length === 0) return null;
  return (
    <div className="rip-notices" role="alert">
      <ul>
        {rejected.map(({ file, error }, index) => (
          <li key={index}>
            <strong>{file.name}</strong>: {format(errorText(labels, error.code), { max: maxFiles })}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="rip-button"
        aria-label={labels.dismiss}
        onClick={(event) => {
          const root = event.currentTarget.closest('.rip-root');
          root?.querySelector<HTMLElement>('.rip-drop')?.focus();
          onDismiss();
        }}
      >
        <Icon name="close" />
      </button>
    </div>
  );
}
