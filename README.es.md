# react-image-prep

Prepara las fotos antes de subirlas: las endereza, las reduce, las comprime hasta un peso máximo y les
quita el GPS y los demás metadatos, todo en el navegador. **Licencia MIT y sin dependencias.**

[English](./README.md)

![Selector con tres fotos, su peso antes y después, y botones para ordenar y quitar](https://unpkg.com/@fullstackcolombia/react-image-prep@0.1.0/docs/preview.png)

## DEMO

Pruébalo en tu navegador: **[probar-plugins.vercel.app/react-image-prep](https://probar-plugins.vercel.app/react-image-prep)**

## Por qué usarlo

- **El límite de peso se cumple.** El resultado cabe en `maxBytes` o recibes un error claro.
- **Privado por defecto.** Quita ubicación, datos de la cámara, comentarios y miniaturas incrustadas.
- **No recomprime por gusto.** Si el original ya pesa menos, lo conserva y solo le quita los metadatos.
- **Las animaciones se conservan.** GIF, WebP y PNG animados mantienen todos sus cuadros.
- **Funciona con formularios normales.** Con `name`, `FormData` trae los archivos ya preparados.
- **Tres niveles.** Componente `<ImagePrep>`, hook `useImagePrep` y función `prepareImage`.
- **Listo para usar.** Clic, arrastrar, pegar o cámara; teclado, temas claro y oscuro, español e inglés.

## Instalación

```bash
npm install @fullstackcolombia/react-image-prep
```

## Inicio rápido

```tsx
import { ImagePrep } from '@fullstackcolombia/react-image-prep';
import '@fullstackcolombia/react-image-prep/styles.css';

export function Fotos() {
  return (
    <form action="/api/fotos" method="post" encType="multipart/form-data">
      <ImagePrep name="fotos" locale="es" maxFiles={5} options={{ maxBytes: 300 * 1024 }} />
      <button type="submit">Subir</button>
    </form>
  );
}
```

El formulario no se puede enviar mientras haya imágenes en preparación.

## Solo la función

```ts
import { prepareImage } from '@fullstackcolombia/react-image-prep';

export async function preparar(archivo: File) {
  const { file, originalSize, size } = await prepareImage(archivo, {
    type: 'image/webp',
    maxWidth: 1600,
    maxBytes: 200 * 1024,
  });
  return { file, ahorro: originalSize - size };
}
```

## Lista controlada

```tsx
import { useState } from 'react';
import { ImagePrep, type ImageItem } from '@fullstackcolombia/react-image-prep';

export function FotosControladas() {
  const [items, setItems] = useState<ImageItem[]>([]);
  return <ImagePrep locale="es" value={items} onChange={setItems} />;
}
```

## Fotos HEIC del iPhone

Safari 17 o superior las lee. Chrome y Firefox no: ahí el error es `heic-unsupported`, salvo que conectes un
decodificador con la opción `decode`. En el README en inglés hay un ejemplo.

## Importante

Valida también en el servidor el tipo y el peso: lo que ocurre en el navegador se puede saltar.

## Más información

Todas las propiedades, el hook, los códigos de error, Next.js, los temas y la migración desde
browser-image-compression están en el
[README en inglés](https://github.com/fullstackcolombia/react-image-prep#readme).

## Licencia

[MIT](./LICENSE) © [FullStack Colombia](https://fullstackcolombia.com)
