import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createZip } from '../zip.js';

test('ZIP: контрольная сумма записывается без поддержки Blob.stream()', async () => {
  const blob = new Blob(['123456789']);
  blob.stream = () => { throw new Error('ReadableStream is unavailable'); };
  const zip = await createZip([{ name: 'frame.png', blob }]);
  const bytes = new DataView(await zip.arrayBuffer());
  const directory = 30 + 'frame.png'.length + blob.size;
  assert.equal(zip.type, 'application/zip');
  assert.equal(bytes.getUint32(14, true), 0xcbf43926);
  assert.equal(bytes.getUint32(directory, true), 0x02014b50);
  assert.equal(bytes.getUint32(directory + 16, true), 0xcbf43926);
});
