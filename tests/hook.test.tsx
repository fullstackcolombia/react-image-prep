// @vitest-environment jsdom
/** Queue behaviour (IP-07) with the engine mocked: nothing is decoded here. */
import { act, cleanup, renderHook } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useImagePrep, type ImageItem, type UseImagePrepOptions } from '../src';
import { calls, engine, finish, image, result, tick } from './helpers/engine';

vi.mock('../src/core/prepare', async () => (await import('./helpers/engine')).engine);

beforeEach(() => {
  calls.length = 0;
  engine.prepareImage.mockClear();
});
afterEach(cleanup);

const mount = (options?: UseImagePrepOptions, strict = false) =>
  renderHook(() => useImagePrep(options), { wrapper: strict ? StrictMode : undefined });

describe('useImagePrep', () => {
  it('processes one image at a time and lists only ready files, in order', async () => {
    const { result: hook } = mount();
    act(() => hook.current.add([image('a'), image('b')]));
    await tick();
    expect(calls).toHaveLength(1);
    await finish(0);
    expect(hook.current.files.map((file) => file.name)).toEqual(['a']);
    await finish(1);
    act(() => hook.current.move(hook.current.items[1]!.id, 0));
    expect(hook.current.files.map((file) => file.name)).toEqual(['b', 'a']);
    expect(hook.current.isProcessing).toBe(false);
  });

  it('does the work once in StrictMode, also for a default queued item', async () => {
    const queued: ImageItem = { id: 'x', source: image('x'), status: 'queued' };
    const { result: hook } = mount({ defaultValue: [queued] }, true);
    await tick();
    expect(calls).toHaveLength(1);
    act(() => hook.current.add([image('y')]));
    await finish(0);
    await finish(1);
    expect(engine.prepareImage).toHaveBeenCalledTimes(2);
    expect(hook.current.files).toHaveLength(2);
  });

  it('aborts a removed item and goes on after a failure', async () => {
    const onError = vi.fn();
    const { result: hook } = mount({ onError });
    act(() => hook.current.add([image('a'), image('b'), image('c')]));
    await tick();
    act(() => hook.current.remove(hook.current.items[0]!.id));
    expect(calls[0]!.signal.aborted).toBe(true);
    await tick();
    await finish(1, new Error('boom'));
    expect(hook.current.items[0]!.status).toBe('error');
    expect(onError).toHaveBeenCalledTimes(1);
    await finish(2);
    expect(hook.current.files.map((file) => file.name)).toEqual(['c']);
    act(() => hook.current.retry(hook.current.items[0]!.id));
    await finish(3);
    expect(hook.current.files).toHaveLength(2);
  });

  it('cancels on unmount', async () => {
    const { result: hook, unmount } = mount();
    act(() => hook.current.add([image('a')]));
    await tick();
    unmount();
    expect(calls[0]!.signal.aborted).toBe(true);
  });

  it('keeps consecutive changes and obeys the external value', async () => {
    const { result: hook } = renderHook(() => {
      const [value, setValue] = useState<ImageItem[]>([]);
      return { ...useImagePrep({ value, onChange: setValue }), setValue };
    });
    act(() => {
      hook.current.add([image('a')]);
      hook.current.add([image('b')]);
    });
    expect(hook.current.items).toHaveLength(2);
    await tick();
    act(() => hook.current.setValue([]));
    expect(calls[0]!.signal.aborted).toBe(true);
    expect(hook.current.items).toEqual([]);
  });

  it('does not loop when a controlled parent ignores changes', async () => {
    const value: ImageItem[] = [{ id: 'x', source: image('x'), status: 'queued' }];
    mount({ value });
    await finish(0);
    await tick();
    expect(calls).toHaveLength(1);
  });

  it('applies new options only to what has not started', async () => {
    const { result: hook, rerender } = renderHook(
      (quality: number) => useImagePrep({ options: { quality } }),
      { initialProps: 0.9 },
    );
    act(() => hook.current.add([image('a'), image('b')]));
    await tick();
    rerender(0.4);
    await finish(0, result('a'));
    await tick();
    expect(calls.map((call) => call.options.quality)).toEqual([0.9, 0.4]);
  });

  it('enforces maxFiles and maxInputBytes', () => {
    const onError = vi.fn();
    const { result: hook } = mount({ maxFiles: 1, maxInputBytes: 5, onError });
    act(() => hook.current.add([image('big', 9), image('a'), image('b')]));
    expect(hook.current.items.map((item) => item.source.name)).toEqual(['a']);
    expect(onError.mock.calls.map(([error]) => error.code)).toEqual([
      'input-too-large',
      'too-many-files',
    ]);
  });
});
