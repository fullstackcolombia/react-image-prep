import { useLayoutEffect, useRef, type RefObject } from 'react';

/** A ref holding the value of the last committed render, for callbacks and async work. */
export function useLatest<T>(value: T): RefObject<T> {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
