import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { compressStillImage, webpFileName } from '../../../src/modules/attachments/attachmentCompression.js';

let dir: string;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'overcord-compression-test-'));
});

afterEach(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

async function write(name: string, bytes: Buffer): Promise<{ file: string; size: number }> {
  const file = path.join(dir, name);
  await fs.writeFile(file, bytes);
  return { file, size: bytes.length };
}

// a photo-like picture (noise compresses badly as PNG and well as lossy WebP)
async function noisyPng(width = 800, height = 600): Promise<Buffer> {
  return sharp(crypto.randomBytes(width * height * 3), { raw: { width, height, channels: 3 } }).png().toBuffer();
}

describe('compressStillImage', () => {
  test('re-encodes a still PNG to a smaller WebP, in place', async () => {
    const { file, size } = await write('foto.png', await noisyPng());
    const compressed = await compressStillImage(file, size);
    assert.ok(compressed !== null && compressed < size, `${compressed} < ${size}`);
    const meta = await sharp(file).metadata();
    assert.equal(meta.format, 'webp');
    assert.equal((await fs.stat(file)).size, compressed);
    assert.deepEqual([meta.width, meta.height], [800, 600]);
  });

  test('applies the EXIF orientation and leaves the metadata out', async () => {
    const photo = await sharp(await noisyPng(400, 200)).jpeg({ quality: 100 }).withMetadata({ orientation: 6 }).toBuffer();
    const { file, size } = await write('celular.jpg', photo);
    assert.ok(await compressStillImage(file, size));
    const meta = await sharp(file).metadata();
    assert.deepEqual([meta.width, meta.height], [200, 400]);
    assert.equal(meta.orientation, undefined);
    assert.equal(meta.exif, undefined);
  });

  test('keeps a picture its WebP would not make smaller', async () => {
    // already a low-quality WebP: the 80% one would be larger
    const small = await sharp(await noisyPng()).webp({ quality: 20 }).toBuffer();
    const { file, size } = await write('pequena.webp', small);
    assert.equal(await compressStillImage(file, size), null);
    assert.deepEqual(await fs.readFile(file), small);
  });

  test('leaves animations and files that are not pictures alone', async () => {
    const frames = await sharp({ create: { width: 64, height: 64 * 3, channels: 4, background: '#f00' } }).gif().toBuffer();
    const animated = await sharp(frames, { animated: true }).toBuffer();
    for (const [name, bytes] of [['a.gif', animated], ['nota.png', Buffer.from('não é uma imagem')]] as const) {
      const { file, size } = await write(name, bytes);
      assert.equal(await compressStillImage(file, size), null, name);
      assert.deepEqual(await fs.readFile(file), bytes, name);
    }
  });
});

describe('webpFileName', () => {
  test('swaps the extension, or adds one', () => {
    assert.equal(webpFileName('férias.JPG'), 'férias.webp');
    assert.equal(webpFileName('print'), 'print.webp');
    assert.equal(webpFileName('.png'), 'imagem.webp');
  });
});
