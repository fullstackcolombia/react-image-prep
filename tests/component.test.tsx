// @vitest-environment jsdom
/** Selection and list (IP-08, IP-09) in jsdom: no layout, no real decoding, engine mocked. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ImagePrep, ImagePrepError, type ImagePrepHandle, type ImagePrepProps } from '../src';
import { calls, finish, image, tick } from './helpers/engine';

vi.mock('../src/core/prepare', async () => (await import('./helpers/engine')).engine);

let created = 0;
let revoked = 0;

beforeEach(() => {
  calls.length = 0;
  created = revoked = 0;
  URL.createObjectURL = () => `blob:test/${(created += 1)}`;
  URL.revokeObjectURL = () => void (revoked += 1);
});
afterEach(cleanup);

function mount(props: ImagePrepProps = {}) {
  const handle = createRef<ImagePrepHandle>();
  const view = render(
    <StrictMode>
      <ImagePrep {...props} ref={handle} />
    </StrictMode>,
  );
  const root = view.container.querySelector<HTMLElement>('.rip-root')!;
  const input = view.container.querySelector<HTMLInputElement>('input[type=file]')!;
  const choose = (...files: File[]) => fireEvent.change(input, { target: { files } });
  const transfer = (...files: File[]) => ({ files, types: ['Files'] });
  return { ...view, handle, root, input, choose, transfer };
}

const rows = () => screen.queryAllByRole('listitem');

describe('<ImagePrep>', () => {
  it('keeps its own class next to the one it receives', () => {
    const { root } = mount({ className: 'mine', theme: 'dark' });
    expect(root.className).toBe('rip-root rip-theme-dark mine');
  });

  it('adds by input, drop and paste, and exposes the handle', async () => {
    const { root, input, choose, transfer, handle } = mount({ capture: 'user' });
    expect(input.getAttribute('capture')).toBe('user');
    choose(image('a'));
    fireEvent.drop(root, { dataTransfer: transfer(image('b')) });
    fireEvent.paste(root, { clipboardData: transfer(image('c')) });
    expect(rows()).toHaveLength(3);
    expect(input.value).toBe('');
    await finish(0);
    expect(handle.current!.getFiles().map((file) => file.name)).toEqual(['a']);
    act(() => handle.current!.clear());
    expect(rows()).toHaveLength(0);
  });

  it('shows rejections and item errors, with retry, in Spanish', async () => {
    const { choose } = mount({ locale: 'es', maxFiles: 1 });
    choose(image('a'), image('b'));
    expect(screen.getByRole('alert').textContent).toContain('Máximo de imágenes: 1.');
    await finish(0, new Error('x'));
    expect(screen.getByText('No se pudo procesar la imagen.')).toBeTruthy();
    fireEvent.click(screen.getByText('Reintentar'));
    await finish(1);
    expect(screen.getByText('Lista')).toBeTruthy();
  });

  it('offers no retry for files that can never be prepared', async () => {
    const { choose } = mount();
    choose(image('a'));
    await finish(0, new ImagePrepError('unsupported-type', 'x'));
    expect(screen.getByText('This file is empty or is not a supported image.')).toBeTruthy();
    expect(screen.queryByText('Retry')).toBeNull();
  });

  it('accepts label overrides and reorders with buttons', () => {
    const { choose } = mount({ labels: { moveDown: 'Later {name}' } });
    choose(image('a'), image('b'));
    fireEvent.click(screen.getByLabelText('Later a'));
    expect(rows().map((row) => row.querySelector('.rip-name')!.textContent)).toEqual(['b', 'a']);
  });

  it('replaces the image when multiple is false', () => {
    const { choose, input } = mount({ multiple: false });
    expect(input.multiple).toBe(false);
    choose(image('a'));
    choose(image('b'));
    expect(rows()).toHaveLength(1);
    expect(screen.getByText('b')).toBeTruthy();
  });

  it('blocks everything when disabled or read only', () => {
    for (const lock of [{ disabled: true }, { readOnly: true }]) {
      const items = [{ id: 'x', source: image('x'), status: 'error' as const }];
      const { root, transfer, unmount } = mount({ ...lock, defaultValue: items });
      expect(fireEvent.drop(root, { dataTransfer: transfer(image('b')) })).toBe(false);
      fireEvent.paste(root, { clipboardData: transfer(image('c')) });
      expect(rows()).toHaveLength(1);
      expect([...root.querySelectorAll('button')].every((button) => button.disabled)).toBe(true);
      unmount();
    }
  });

  it('revokes every object URL and hides a broken thumbnail', async () => {
    const { choose, container, unmount } = mount();
    choose(image('a'));
    await finish(0);
    await tick();
    expect(created - revoked).toBe(1);
    fireEvent.error(container.querySelector('img')!);
    expect(container.querySelector('img')).toBeNull();
    unmount();
    expect(revoked).toBe(created);
  });
});
