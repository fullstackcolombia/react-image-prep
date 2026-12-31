# react-image-prep 📸

**Get photos ready before you upload them.** Straighten, resize, compress to an exact size limit and
remove GPS and other metadata, in the browser. Use the ready-made component, the hook or a single function.

[![npm version](https://img.shields.io/npm/v/@fullstackcolombia/react-image-prep)](https://www.npmjs.com/package/@fullstackcolombia/react-image-prep)
[![license](https://img.shields.io/npm/l/@fullstackcolombia/react-image-prep)](https://www.npmjs.com/package/@fullstackcolombia/react-image-prep)
![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue)
![React](https://img.shields.io/badge/React-18%20%7C%2019-61dafb)
![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)

![Image picker with three photos, their size before and after, and buttons to reorder and remove](https://unpkg.com/@fullstackcolombia/react-image-prep@0.1.0/docs/preview.png)

MIT licensed. No account, no network requests, no runtime dependencies.
Documentación en español: [README.es.md](https://github.com/fullstackcolombia/react-image-prep/blob/main/README.es.md)

## 🎮 DEMO

Try it in your browser: **[probar-plugins.vercel.app/react-image-prep](https://probar-plugins.vercel.app/react-image-prep)**

## 📚 Contents

- [DEMO](#-demo)
- [Features](#-features)
- [Installation](#-installation)
- [Quick start](#-quick-start)
- [Usage examples](#-usage-examples)
- [How an image is prepared](#-how-an-image-is-prepared)
- [HEIC photos](#-heic-photos)
- [Next.js](#-nextjs-app-router)
- [API reference](#-api-reference)
- [Theming](#-theming)
- [Languages](#-languages)
- [Keyboard and accessibility](#-keyboard-and-accessibility)
- [Troubleshooting](#-troubleshooting)
- [Migrating from browser-image-compression](#-migrating-from-browser-image-compression)

## ✨ Features

- 🎯 **A size limit you can trust**: the result fits in `maxBytes` or you get a clear error, never a bigger file in silence
- 🧭 **Always upright**: EXIF orientation is applied once, for all 8 orientations
- 🔒 **Private by default**: GPS, camera data, comments and embedded thumbnails are removed
- 🪶 **No useless recompression**: if the original is already smaller, it is kept and only its metadata is removed
- 🎞️ **Animations survive**: GIF, WebP and PNG keep every frame and lose their metadata
- 📝 **Works with plain forms**: give it a `name` and `FormData` contains the prepared files
- 🧩 **Three levels**: `<ImagePrep>` component, `useImagePrep` hook and `prepareImage` function
- 🖱️ **Click, drop, paste or camera**, with previews, retry and reordering
- ⌨️ **Keyboard and screen reader support**, light and dark themes, English and Spanish
- ⚡ **SSR safe and typed**: Next.js, Vite and any React 18 or 19 setup

**Common uses:** product photos, profile pictures, receipts and expense reports, inspection photos,
support tickets, and any form that receives pictures taken with a phone.

## 📦 Installation

```bash
npm install @fullstackcolombia/react-image-prep
```

```bash
yarn add @fullstackcolombia/react-image-prep
```

```bash
pnpm add @fullstackcolombia/react-image-prep
```

Then import the stylesheet **once** in your app, for example in `main.tsx` or `app/layout.tsx`:

```tsx
import '@fullstackcolombia/react-image-prep/styles.css';
```

## 🚀 Quick start

```tsx
import { ImagePrep } from '@fullstackcolombia/react-image-prep';
import '@fullstackcolombia/react-image-prep/styles.css';

export function QuickStart() {
  return (
    <form action="/api/photos" method="post" encType="multipart/form-data">
      <ImagePrep name="photos" maxFiles={5} options={{ maxBytes: 300 * 1024 }} />
      <button type="submit">Upload</button>
    </form>
  );
}
```

The form sends the prepared files, each of 300 kB or less. It cannot be submitted while an image is
still being prepared.

## 📖 Usage examples

### 1. Upload with fetch

```tsx
import { useRef } from 'react';
import { ImagePrep, type ImagePrepHandle } from '@fullstackcolombia/react-image-prep';

export function UploadPhotos() {
  const prep = useRef<ImagePrepHandle>(null);

  const upload = async () => {
    const body = new FormData();
    prep.current?.getFiles().forEach((file) => body.append('photos', file));
    const response = await fetch('/api/photos', { method: 'POST', body });
    if (response.ok) prep.current?.clear();
  };

  return (
    <>
      <ImagePrep ref={prep} options={{ maxBytes: 500 * 1024 }} />
      <button type="button" onClick={upload}>
        Upload
      </button>
    </>
  );
}
```

`getFiles()` returns only the images that are ready, in the order shown.

### 2. Just the function

```ts
import { prepareImage } from '@fullstackcolombia/react-image-prep';

export async function toWebp(file: File) {
  const { file: prepared, originalSize, size } = await prepareImage(file, {
    type: 'image/webp',
    maxWidth: 1600,
    maxHeight: 1600,
    maxBytes: 200 * 1024,
  });
  return { prepared, saved: originalSize - size };
}
```

### 3. Controlled list

```tsx
import { useState } from 'react';
import { ImagePrep, type ImageItem } from '@fullstackcolombia/react-image-prep';

export function ControlledPhotos() {
  const [items, setItems] = useState<ImageItem[]>([]);
  const ready = items.filter((item) => item.status === 'ready').length;

  return (
    <>
      <ImagePrep value={items} onChange={setItems} />
      <p>
        {ready} of {items.length} ready
      </p>
      <button type="button" onClick={() => setItems([])}>
        Remove all
      </button>
    </>
  );
}
```

### 4. One picture, from the camera

```tsx
import { ImagePrep } from '@fullstackcolombia/react-image-prep';

export function ProfilePicture() {
  return (
    <ImagePrep
      name="avatar"
      multiple={false}
      capture="user"
      options={{ maxWidth: 512, maxHeight: 512, maxBytes: 100 * 1024 }}
      labels={{ chooseOne: 'Take a picture' }}
    />
  );
}
```

`capture` is a hint for mobile browsers; computers show the usual file dialog.

### 5. Limits and error handling

```tsx
import { useState } from 'react';
import { ImagePrep, type ImagePrepError } from '@fullstackcolombia/react-image-prep';

export function LimitedPhotos() {
  const [log, setLog] = useState<string[]>([]);
  const report = (error: ImagePrepError, file: File) =>
    setLog((lines) => [...lines, `${file.name}: ${error.code}`]);

  return (
    <>
      <ImagePrep
        maxFiles={3}
        maxInputBytes={25 * 1024 * 1024}
        options={{ animated: 'reject' }}
        onError={report}
      />
      <ul>
        {log.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    </>
  );
}
```

The component already shows every error; `onError` is for logging or for your own messages.

### 6. Your own interface with the hook

```tsx
import { useImagePrep } from '@fullstackcolombia/react-image-prep';

export function CustomPicker() {
  const { items, files, isProcessing, add, remove, retry } = useImagePrep({
    maxFiles: 10,
    options: { maxBytes: 300 * 1024 },
  });

  return (
    <div>
      <input
        type="file"
        accept="image/*"
        multiple
        aria-label="Photos"
        onChange={(event) => {
          add(Array.from(event.currentTarget.files ?? []));
          event.currentTarget.value = '';
        }}
      />
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            {item.source.name}: {item.error?.code ?? item.status}
            {item.status === 'error' && (
              <button type="button" onClick={() => retry(item.id)}>
                Retry
              </button>
            )}
            <button type="button" onClick={() => remove(item.id)}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <p>{isProcessing ? 'Preparing…' : `${files.length} ready to upload`}</p>
    </div>
  );
}
```

### 7. Cancel a long job

```ts
import { ImagePrepError, prepareImage } from '@fullstackcolombia/react-image-prep';

export async function prepareWithTimeout(file: File, milliseconds: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), milliseconds);
  try {
    return (await prepareImage(file, { signal: controller.signal })).file;
  } catch (error) {
    if (error instanceof ImagePrepError && error.code === 'aborted') return null;
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
```

### 8. Rename the files

```ts
import { prepareImage } from '@fullstackcolombia/react-image-prep';

export const prepareReceipt = (file: File, receiptId: string) =>
  prepareImage(file, {
    maxBytes: 400 * 1024,
    fileName: (_original, type) => `receipt-${receiptId}.${type === 'image/png' ? 'png' : 'jpg'}`,
  });
```

Without `fileName`, the original name is kept and its extension is corrected to match the real format.

### 9. React Hook Form or any form library

```tsx
import { useState } from 'react';
import { ImagePrep } from '@fullstackcolombia/react-image-prep';

export function FormField({ onFiles }: { onFiles: (files: File[]) => void }) {
  const [busy, setBusy] = useState(false);

  return (
    <fieldset aria-busy={busy}>
      <legend>Photos</legend>
      <ImagePrep
        onChange={(items) => {
          setBusy(items.some(({ status }) => status === 'queued' || status === 'processing'));
          onFiles(items.flatMap(({ result }) => (result ? [result.file] : [])));
        }}
      />
    </fieldset>
  );
}
```

Pass your library's setter as `onFiles`, for example `(files) => setValue('photos', files)`.

### 10. Then annotate it

Combine it with [react-image-markup](https://www.npmjs.com/package/@fullstackcolombia/react-image-markup)
to draw on, redact or crop the prepared picture: pass `result.file` as its `src`.

## ⚙ How an image is prepared

1. The type is read from the bytes, not from the extension or the declared type.
2. The image is turned upright and reduced to fit `maxWidth` × `maxHeight`. It is never enlarged.
3. It is encoded at `quality`. If it exceeds `maxBytes`, the quality goes down to `minQuality` and then
   the dimensions are reduced. If it still does not fit, the error is `cannot-reach-size`.
4. If nothing had to change and the original is smaller, the original is returned without its metadata.

| Input | Default result |
|---|---|
| JPEG | JPEG |
| PNG or WebP, opaque | JPEG, or the original format if that is smaller |
| PNG or WebP, with transparency | PNG, or the original format if that is smaller |
| Animated GIF, WebP or PNG | Same file, all frames, without metadata |
| Still GIF, AVIF | JPEG, or PNG with transparency |
| HEIC | JPEG where the browser can read it; see [HEIC photos](#-heic-photos) |
| SVG and anything else | Rejected with `unsupported-type` |

`result.action` tells you what happened: `reencoded`, `metadata-stripped` or `untouched`.

> **Validate on the server too.** Anything that runs in the browser can be skipped by whoever sends the
> request. Check the type and the size again when you receive the file.

## 📱 HEIC photos

Safari 17 and later can read HEIC; Chrome and Firefox cannot, and there the error is
`heic-unsupported`. To support them, plug in a decoder. No decoder is bundled because they are large. With
[heic-to](https://www.npmjs.com/package/heic-to) (LGPL-3.0), loaded only when it is needed:

```jsx
import { ImagePrep } from '@fullstackcolombia/react-image-prep';

const decode = async (file) => {
  const { heicTo } = await import('heic-to');
  return heicTo({ blob: file, type: 'image/jpeg', quality: 0.92 });
};

export function PhotosWithHeic() {
  return <ImagePrep options={{ decode }} />;
}
```

`decode` is called only for HEIC files that the browser cannot read.

## ▲ Next.js (App Router)

Import the stylesheet once in `app/layout.tsx`:

```tsx
import '@fullstackcolombia/react-image-prep/styles.css';
import type { ReactNode } from 'react';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
```

The package already includes `"use client"`, so a Server Component can render it inside a form with a
Server Action:

```tsx
import { ImagePrep } from '@fullstackcolombia/react-image-prep';

async function savePhotos(formData: FormData) {
  'use server';
  const photos = formData.getAll('photos').filter((entry) => entry instanceof File && entry.size > 0);
  // Validate type and size again here, then store `photos`.
  await Promise.resolve(photos);
}

export default function Page() {
  return (
    <form action={savePhotos}>
      <ImagePrep name="photos" maxFiles={3} options={{ maxBytes: 250 * 1024 }} />
      <button type="submit">Save</button>
    </form>
  );
}
```

- Next.js limits the body of a Server Action to 1 MB by default. Choose `maxFiles` × `maxBytes` to stay
  under it, or raise `serverActions.bodySizeLimit`.
- React 19 resets the form when the action finishes, which also empties the component.
- In a Server Component pass only plain values. Functions such as `onChange` or `decode` need a file of
  yours with `"use client"`.

## 📋 API reference

### `<ImagePrep>` props

| Prop | Type | Default | Description |
|---|---|---|---|
| `options` | `PrepareOptions` | – | How images are prepared; see below. Changes affect only images not yet processed |
| `name` | `string` | – | Form field that carries the prepared files |
| `multiple` | `boolean` | `true` | With `false`, a new image replaces the current one |
| `maxFiles` | `number` | – | Maximum number of images |
| `maxInputBytes` | `number` | – | Maximum size of each original file |
| `value` | `ImageItem[]` | – | Controlled list |
| `defaultValue` | `ImageItem[]` | `[]` | Initial list when uncontrolled |
| `onChange` | `(items: ImageItem[]) => void` | – | Called on every change, including status changes |
| `onError` | `(error: ImagePrepError, file: File) => void` | – | Rejected files and failed images |
| `capture` | `'user' \| 'environment'` | – | Asks mobile browsers to open the camera |
| `disabled` | `boolean` | `false` | Blocks everything and leaves the field out of the form |
| `readOnly` | `boolean` | `false` | Blocks changes; the files are still sent with the form |
| `theme` | `'light' \| 'dark' \| 'auto'` | `'auto'` | `auto` follows the system |
| `locale` | `'en' \| 'es'` | `'en'` | Language |
| `labels` | `Partial<Labels>` | – | Replaces any text |
| `className` | `string` | – | Added to the root element |
| `style` | `CSSProperties` | – | Applied to the root element |
| `ref` | `Ref<ImagePrepHandle>` | – | Methods below |

### Ref methods

| Method | Description |
|---|---|
| `open()` | Opens the file dialog, unless disabled or read only. Call it from a user action |
| `clear()` | Removes every image, even when disabled or read only |
| `getFiles()` | Prepared files that are ready, in order |

### `prepareImage(file, options?)`

Returns `Promise<PreparedImage>` and rejects with `ImagePrepError`.

| Option | Type | Default | Description |
|---|---|---|---|
| `maxWidth`, `maxHeight` | `number` | `2048` | Never enlarges. `Infinity` removes the limit, up to 16.7 megapixels |
| `maxBytes` | `number` | – | Size limit of the result |
| `type` | `'auto' \| 'image/jpeg' \| 'image/webp' \| 'image/png'` | `'auto'` | If the browser cannot write WebP, JPEG or PNG is used |
| `quality` | `number` | `0.82` | Starting quality, 0 to 1 |
| `minQuality` | `number` | `0.5` | Lowest quality before reducing dimensions |
| `background` | `string` | `'#ffffff'` | Behind transparent pixels when the result is JPEG |
| `animated` | `'keep' \| 'flatten' \| 'reject'` | `'keep'` | `flatten` uses the first frame |
| `fileName` | `(original: string, type: string) => string` | – | Name of the result |
| `decode` | `(file: Blob) => Promise<Blob>` | – | Decoder for HEIC files |
| `signal` | `AbortSignal` | – | Cancels the job |

| `PreparedImage` | Type | Description |
|---|---|---|
| `file` | `File` | The result |
| `width`, `height` | `number` | Final dimensions |
| `originalSize`, `size` | `number` | Bytes before and after |
| `type` | `string` | Real format of the result |
| `action` | `'reencoded' \| 'metadata-stripped' \| 'untouched'` | What was done |

### `useImagePrep(options?)`

Accepts `options`, `maxFiles`, `maxInputBytes`, `value`, `defaultValue`, `onChange` and `onError`, as in
the component. Images are prepared one at a time.

| Returns | Description |
|---|---|
| `items` | `ImageItem[]`: `id`, `source`, `status` (`queued`, `processing`, `ready`, `error`), `result?`, `error?` |
| `files` | Prepared files that are ready, in order |
| `isProcessing` | Whether something is queued or being prepared |
| `add(files)` | Adds files |
| `remove(id)` | Removes one, cancelling it if needed |
| `retry(id)` | Prepares it again with the current options |
| `move(id, toIndex)` | Changes its position |
| `clear()` | Removes all |

### Error codes

Every failure is an `ImagePrepError` with a `code`:

| Code | Meaning |
|---|---|
| `unsupported-type` | Not a supported image, whatever its extension says |
| `heic-unsupported` | HEIC in a browser that cannot read it, without `decode` |
| `decode-failed` | Damaged file, or `decode` failed |
| `encode-failed` | The browser could not draw or write the image, usually for lack of memory |
| `cannot-reach-size` | It does not fit in `maxBytes` |
| `too-many-files` | Over `maxFiles` |
| `input-too-large` | Over `maxInputBytes`, or more than 268 megapixels |
| `animated-rejected` | Animated file with `animated: 'reject'` |
| `aborted` | Cancelled with `signal` |
| `unsupported-environment` | Called outside a browser |

Exported types: `ImageItem`, `ImagePrepErrorCode`, `ImagePrepHandle`, `ImagePrepProps`, `Labels`, `Locale`,
`OutputType`, `PreparedImage`, `PrepareOptions`, `UseImagePrepOptions`, `UseImagePrepResult`.

## 🎨 Theming

Set `theme`, and override these variables on `.rip-root` or with `style`:

| Variable | Light | Dark | Used for |
|---|---|---|---|
| `--rip-accent` | `#2563eb` | `#6ea8fe` | Focus and highlights |
| `--rip-bg` | `#ffffff` | `#0d1117` | Rows |
| `--rip-surface` | `#f6f8fa` | `#161b22` | Drop area |
| `--rip-fg` | `#1f2328` | `#e6edf3` | Text |
| `--rip-muted` | `#59636e` | `#9da7b3` | Secondary text |
| `--rip-border` | `#d1d9e0` | `#30363d` | Row borders |
| `--rip-control-border` | `#818b98` | `#6e7681` | Borders of controls |
| `--rip-danger` | `#b42318` | `#ff9b93` | Errors |
| `--rip-danger-bg` | `#fef3f2` | `#2d1518` | Error background |
| `--rip-radius` | `10px` | `10px` | Corners |

```tsx
import type { CSSProperties } from 'react';
import { ImagePrep } from '@fullstackcolombia/react-image-prep';

const brand = { '--rip-accent': '#0f766e', '--rip-radius': '4px' } as CSSProperties;

export const BrandedPicker = () => <ImagePrep theme="light" style={brand} />;
```

![The same picker in dark theme](https://unpkg.com/@fullstackcolombia/react-image-prep@0.1.0/docs/dark.png)

## 🌍 Languages

English and Spanish are included. Replace any text with `labels`; keep the `{name}`-style placeholders:

```tsx
import { ImagePrep } from '@fullstackcolombia/react-image-prep';

export const PortuguesePicker = () => (
  <ImagePrep
    labels={{
      choose: 'Escolher imagens',
      hint: 'ou arraste-as para cá',
      ready: 'Pronta',
      remove: 'Remover {name}',
    }}
  />
);
```

Your editor autocompletes every key through the `Labels` type.

## ⌨ Keyboard and accessibility

| Key | Action |
|---|---|
| `Tab` / `Shift+Tab` | Move between the picker and the buttons of each image |
| `Enter` / `Space` | Choose files, move, retry or remove |
| `Ctrl+V` / `⌘V` | Paste images while the focus is inside the component |

- Reordering works with buttons, not only by dragging, and the focus stays on the image you moved.
- After removing an image the focus goes to the next one.
- Added, ready, failed, moved and removed images are announced to screen readers.
- Text and controls meet WCAG AA contrast in both themes. Animations respect `prefers-reduced-motion`.

## 🛠 Troubleshooting

**The component has no styles.** Import `@fullstackcolombia/react-image-prep/styles.css` once in your app.

**The form is not submitted.** While images are being prepared the field is invalid on purpose. Images
with an error do not block the form and are not sent.

**The result is `cannot-reach-size`.** The limit is too low, or it is an animation, which cannot be
compressed without losing frames. Raise `maxBytes`, or use `animated: 'flatten'`.

**A PNG gets much smaller in dimensions.** PNG has no quality setting, so `maxBytes` can only be met by
reducing dimensions. Use `type: 'image/webp'` for photos with transparency.

**I asked for WebP and got JPEG or PNG.** That browser cannot write WebP. Use `result.type`; the file
extension already matches it.

**Part of a photo is blank.** The file was cut off, for example by an interrupted download, and the browser
could only read its first part. The library returns what can be read; if nothing can, the error is
`decode-failed`.

**`document is not defined`.** `prepareImage` needs a browser canvas. Call it from an event or an effect,
not on the server.

## 🔄 Migrating from browser-image-compression

```ts
import { prepareImage } from '@fullstackcolombia/react-image-prep';

// Before: const output = await imageCompression(file, { maxSizeMB: 1, maxWidthOrHeight: 1920 });
export async function compress(file: File): Promise<File> {
  const { file: output } = await prepareImage(file, {
    maxBytes: 1024 * 1024,
    maxWidth: 1920,
    maxHeight: 1920,
  });
  return output;
}
```

| browser-image-compression | react-image-prep |
|---|---|
| `maxSizeMB: 1` | `maxBytes: 1024 * 1024` |
| `maxWidthOrHeight` | `maxWidth` and `maxHeight` |
| `fileType` | `type` |
| `initialQuality` | `quality` |
| `signal` | `signal` |
| `useWebWorker` | Not available: work runs on the main thread, one image at a time |
| `onProgress` | Not available: use `status` in `useImagePrep` |
| `preserveExif` | Not available: metadata is always removed |

## 🤝 Contributing

Report bugs and suggest ideas in [GitHub issues](https://github.com/fullstackcolombia/react-image-prep/issues).
To work on the code:

```bash
npm install
npm test
npm run build
```

## 📄 License

MIT © [FullStack Colombia](https://fullstackcolombia.com)

---

<div align="center">
  <p>Made with ❤️ by <a href="https://fullstackcolombia.com">FullStack Colombia</a></p>
  <p>Also by us: <a href="https://www.npmjs.com/package/@fullstackcolombia/react-image-markup">react-image-markup</a>, an image annotation editor for React · <a href="https://www.npmjs.com/package/@fullstackcolombia/roseselect">RoseSelector</a>, an azimuth and compass selector</p>
</div>
