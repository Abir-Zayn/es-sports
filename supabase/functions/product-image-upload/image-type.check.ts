// Self-check, kept out of Jest: node --experimental-strip-types image-type.check.ts
import assert from 'node:assert/strict';
import { sniffImageType } from './image-type.ts';

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));

assert.equal(sniffImageType(bytes([0xff, 0xd8, 0xff, 0xe0]))?.mime, 'image/jpeg');
assert.equal(sniffImageType(bytes([0x89], 'PNG\r\n\x1a\n'))?.ext, 'png');
assert.equal(sniffImageType(bytes('RIFF', [1, 2, 3, 4], 'WEBPVP8 '))?.ext, 'webp');
assert.equal(sniffImageType(bytes('<svg xmlns="http://www.w3.org/2000/svg">')), null);
assert.equal(sniffImageType(bytes('GIF89a')), null);
assert.equal(sniffImageType(new Uint8Array()), null);
console.log('image-type: ok');
