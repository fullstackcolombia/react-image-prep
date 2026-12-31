/**
 * jsdom has no `DataTransfer` and only accepts a native `FileList` in `input.files`, so both are
 * simulated. `new FormData(form)` therefore cannot see these files here; that is checked in a
 * real browser.
 */
export function installDataTransfer(): () => void {
  class FakeDataTransfer {
    files: File[] = [];
    items = { add: (file: File) => void this.files.push(file) };
  }
  const stored = new WeakMap<HTMLInputElement, File[]>();
  const original = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'files')!;
  Object.defineProperty(HTMLInputElement.prototype, 'files', {
    configurable: true,
    get(this: HTMLInputElement) {
      return stored.get(this) ?? original.get!.call(this);
    },
    set(this: HTMLInputElement, files: File[]) {
      stored.set(this, files);
    },
  });
  Object.assign(globalThis, { DataTransfer: FakeDataTransfer });
  return () => {
    Object.defineProperty(HTMLInputElement.prototype, 'files', original);
    Reflect.deleteProperty(globalThis, 'DataTransfer');
  };
}
