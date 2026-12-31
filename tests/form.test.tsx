// @vitest-environment jsdom
/** Native form integration (IP-10), with `DataTransfer` simulated and the engine mocked. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ImagePrep, type ImageItem, type ImagePrepProps } from '../src';
import { calls, finish, image, result, tick } from './helpers/engine';
import { installDataTransfer } from './helpers/form';

vi.mock('../src/core/prepare', async () => (await import('./helpers/engine')).engine);

let restore: () => void;
beforeEach(() => {
  calls.length = 0;
  restore = installDataTransfer();
  URL.createObjectURL = () => 'blob:test';
  URL.revokeObjectURL = () => undefined;
});
afterEach(() => {
  cleanup();
  restore();
});

function mount(...props: ImagePrepProps[]) {
  const submit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
  const view = render(
    <StrictMode>
      <form onSubmit={submit}>
        {props.map((own, index) => (
          <ImagePrep key={index} {...own} />
        ))}
      </form>
    </StrictMode>,
  );
  const form = view.container.querySelector('form')!;
  const field = (name: string) => form.querySelector<HTMLInputElement>(`input[name=${name}]`)!;
  const names = (name: string) => Array.from(field(name).files!, (file) => file.name);
  const choose = (index: number, ...files: File[]) => {
    const picker = form.querySelectorAll<HTMLInputElement>('input[type=file][hidden]')[index]!;
    fireEvent.change(picker, { target: { files } });
  };
  return { ...view, form, field, names, choose, submit };
}

describe('<ImagePrep name>', () => {
  it('holds the prepared files and blocks submission while pending', async () => {
    const { form, field, names, choose } = mount({ name: 'photos', locale: 'es' });
    choose(0, image('a'), image('b'));
    expect(form.checkValidity()).toBe(false);
    expect(field('photos').validationMessage).toBe('Espere a que las imágenes estén listas.');
    await finish(0, result('a.jpg'));
    expect(names('photos')).toEqual([]);
    await finish(1, new Error('bad'));
    // The failed image neither blocks nor travels.
    expect(form.checkValidity()).toBe(true);
    expect(names('photos')).toEqual(['a.jpg']);
    fireEvent.click(screen.getByLabelText('Quitar a.jpg'));
    expect(names('photos')).toEqual([]);
  });

  it('is named, out of the tab order, and the picker is not submitted', () => {
    const { form, field } = mount({ name: 'photos' });
    expect(field('photos').tabIndex).toBe(-1);
    expect(field('photos').getAttribute('aria-label')).toBe('Prepared images');
    expect(form.querySelectorAll('input[name]')).toHaveLength(1);
    expect(form.querySelector('input[hidden]')!.hasAttribute('name')).toBe(false);
  });

  it('adds nothing without name and excludes a disabled field', () => {
    const { form } = mount({});
    expect(form.querySelectorAll('input')).toHaveLength(1);
    cleanup();
    expect(mount({ name: 'x', disabled: true }).field('x').disabled).toBe(true);
  });

  it('follows the order of a controlled list and keeps components independent', async () => {
    const items: ImageItem[] = ['b', 'a'].map((name) => ({
      id: name,
      source: image(`raw-${name}`),
      status: 'ready',
      result: result(name),
    }));
    const { names } = mount({ name: 'one', value: items }, { name: 'two' });
    expect(names('one')).toEqual(['b', 'a']);
    expect(names('two')).toEqual([]);
  });

  it('empties on form.reset(), unless the reset is cancelled', async () => {
    const { form, names, choose } = mount({ name: 'photos' });
    choose(0, image('a'));
    await finish(0, result('a.jpg'));
    const cancel = (event: Event) => event.preventDefault();
    form.addEventListener('reset', cancel);
    act(() => form.reset());
    await tick();
    expect(names('photos')).toEqual(['a.jpg']);
    form.removeEventListener('reset', cancel);
    act(() => form.reset());
    await tick();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(names('photos')).toEqual([]);
  });

  it('never submits from its own buttons', async () => {
    const { form, choose, submit } = mount({ name: 'photos', maxFiles: 2 });
    choose(0, image('a'), image('b'), image('c'));
    await finish(0, new Error('x'));
    await finish(1);
    const buttons = [...form.querySelectorAll('button')];
    expect(buttons.every((button) => button.type === 'button')).toBe(true);
    buttons.forEach((button) => fireEvent.click(button));
    expect(submit).not.toHaveBeenCalled();
  });
});
