/** Stand-in for `prepareImage` whose calls are resolved by the test. */
import { act } from '@testing-library/react';
import { vi } from 'vitest';
import type { PreparedImage, PrepareOptions } from '../../src';

interface Call {
  source: File;
  options: PrepareOptions;
  signal: AbortSignal;
  resolve: (value: PreparedImage) => void;
  reject: (error: unknown) => void;
}

export const calls: Call[] = [];

export const engine = {
  prepareImage: vi.fn(
    (source: File, options: PrepareOptions) =>
      new Promise<PreparedImage>((resolve, reject) => {
        calls.push({ source, options, signal: options.signal!, resolve, reject });
      }),
  ),
};

export const image = (name: string, size = 3) => new File(['x'.repeat(size)], name);

export const result = (name: string): PreparedImage => ({
  file: new File(['p'], name),
  width: 1,
  height: 1,
  originalSize: 3,
  size: 1,
  type: 'image/jpeg',
  action: 'reencoded',
});

/** Lets the deferred job start. */
export const tick = () => act(() => new Promise<void>((done) => setTimeout(done, 5)));

/** Settles call `index`, waiting for it to exist first. */
export async function finish(index: number, outcome?: PreparedImage | Error): Promise<void> {
  await tick();
  const call = calls[index]!;
  await act(async () => {
    if (outcome instanceof Error) call.reject(outcome);
    else call.resolve(outcome ?? result(call.source.name));
  });
}
