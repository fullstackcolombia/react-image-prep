// @vitest-environment jsdom
/** Focus and announcements (IP-11). jsdom has no layout, so sizes and colours are not covered. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ImagePrep } from '../src';
import { calls, finish, image } from './helpers/engine';

vi.mock('../src/core/prepare', async () => (await import('./helpers/engine')).engine);

beforeEach(() => {
  calls.length = 0;
  URL.createObjectURL = () => 'blob:test';
  URL.revokeObjectURL = () => undefined;
});
afterEach(cleanup);

function mount(...names: string[]) {
  const { container } = render(
    <StrictMode>
      <ImagePrep />
    </StrictMode>,
  );
  const picker = container.querySelector('input[type=file]')!;
  fireEvent.change(picker, { target: { files: names.map((name) => image(name)) } });
  const said = () => screen.getByRole('status').textContent;
  const press = (label: string) => fireEvent.click(screen.getByLabelText(label));
  const focused = () => document.activeElement!.getAttribute('aria-label');
  return { container, said, press, focused };
}

describe('focus', () => {
  it('goes to the next row, then the previous one, then the selection button', () => {
    const { press, focused, container } = mount('a', 'b', 'c');
    press('Remove b');
    expect(focused()).toBe('Remove c');
    press('Remove c');
    expect(focused()).toBe('Remove a');
    press('Remove a');
    expect(document.activeElement).toBe(container.querySelector('.rip-drop'));
  });

  it('stays on the moved item, also when its button becomes disabled', () => {
    const { press, focused } = mount('a', 'b', 'c');
    press('Move a down');
    expect(focused()).toBe('Move a down');
    press('Move a down');
    expect(focused()).toBe('Move a up');
  });
});

describe('announcements', () => {
  it('summarises a large batch once instead of per image', async () => {
    const names = Array.from({ length: 20 }, (_, index) => `p${index}`);
    const { said } = mount(...names);
    expect(said()).toBe('20 images added.');
    const region = screen.getByRole('status');
    const heard: string[] = [];
    new MutationObserver(() => heard.push(region.textContent!)).observe(region, {
      childList: true,
    });
    for (let index = 0; index < names.length; index += 1) await finish(index);
    expect(heard).toEqual(['20 images ready.']);
  }, 30_000);

  it('names errors, moves and removals', async () => {
    const { said, press } = mount('a', 'b');
    await finish(0);
    await finish(1, new Error('x'));
    expect(said()).toBe('a ready. b: The image could not be processed.');
    expect(screen.getByLabelText('Retry b')).toBeTruthy();
    press('Move b up');
    expect(said()).toBe('b moved to position 1 of 2.');
    press('Remove b');
    expect(said()).toBe('b removed.');
  });
});
