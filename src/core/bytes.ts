/** Bounds-safe byte readers shared by the container parsers (IP-02). Pure, no DOM. */
export type Bytes = Uint8Array<ArrayBuffer>;

/** Reads past the end as 0, so malformed lengths never throw. */
export const u8 = (b: Uint8Array, o: number): number => b[o] ?? 0;
export const u16be = (b: Uint8Array, o: number): number => (u8(b, o) << 8) | u8(b, o + 1);
export const u16le = (b: Uint8Array, o: number): number => u8(b, o) | (u8(b, o + 1) << 8);
export const u24le = (b: Uint8Array, o: number): number => u16le(b, o) | (u8(b, o + 2) << 16);
export const u32be = (b: Uint8Array, o: number): number => u16be(b, o) * 0x10000 + u16be(b, o + 2);
export const u32le = (b: Uint8Array, o: number): number => u16le(b, o + 2) * 0x10000 + u16le(b, o);

/** Latin-1 text of `length` bytes, shorter if the data ends first. */
export function ascii(b: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...b.subarray(offset, offset + length));
}

/** CRC-32 as PNG defines it. Browsers ignore a chunk whose checksum is wrong. */
export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function concat(parts: readonly Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
