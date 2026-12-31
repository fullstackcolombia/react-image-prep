/**
 * Thumbnail of a blob (IP-09). The object URL lives exactly as long as the effect, so it is
 * revoked on removal, change and unmount. An unreadable image shows a placeholder.
 */
import { useEffect, useRef, useState } from 'react';

export function Thumbnail({ blob }: { blob: Blob | null }) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [broken, setBroken] = useState<Blob | null>(null);
  const visible = blob !== null && broken !== blob;

  useEffect(() => {
    const image = imageRef.current;
    if (!image || !blob) return;
    const url = URL.createObjectURL(blob);
    image.src = url;
    return () => {
      image.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
  }, [blob, visible]);

  if (!visible) return <span className="rip-thumb rip-thumb-empty" aria-hidden="true" />;
  return (
    <img
      ref={imageRef}
      className="rip-thumb"
      alt=""
      draggable={false}
      onError={(event) => {
        // Ignores the error some browsers fire after `src` is removed.
        if (event.currentTarget.getAttribute('src')) setBroken(blob);
      }}
    />
  );
}
