// Photo storage on Cloudinary (used on hosts whose disk is wiped on restart).
// Cloudinary itself is replaced by a fake fetch, so this test needs no account.
import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';

process.env.CLOUDINARY_URL = 'cloudinary://111222333:test-secret@demo-cloud';
const { processUploadedImages, unlinkUploadedImages, cloudinaryPublicId, cloudinarySignature } =
  await import('../src/middleware/upload.js');

const calls = [];
let failUploads = false;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const fields = Object.fromEntries([...init.body.entries()].map(([k, v]) => [k, v]));
  calls.push({ url, fields });
  if (url.endsWith('/upload')) {
    if (failUploads) return new Response(JSON.stringify({ error: { message: 'boom' } }), { status: 500 });
    return Response.json({
      secure_url: `https://res.cloudinary.com/demo-cloud/image/upload/v1700000000/${fields.public_id}.webp`,
    });
  }
  return Response.json({ result: 'ok' });
};
test.after(() => {
  globalThis.fetch = realFetch;
});

const png = await sharp({
  create: { width: 40, height: 30, channels: 3, background: { r: 200, g: 50, b: 50 } },
})
  .png()
  .toBuffer();

test('signature matches the example in Cloudinary docs', () => {
  const sig = cloudinarySignature(
    { eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop', public_id: 'sample_image', timestamp: 1315060510 },
    'abcd'
  );
  assert.equal(sig, 'bfd09f95f331f558cbd1320e67aa8d488770583e');
});

test('uploads go to Cloudinary as signed webp and store the https URL', async () => {
  calls.length = 0;
  const saved = await processUploadedImages([{ buffer: png }], ['red wallet']);

  assert.equal(saved.length, 1);
  assert.equal(saved[0].alt, 'red wallet');
  assert.match(saved[0].path, /^https:\/\/res\.cloudinary\.com\/demo-cloud\/image\/upload\/v\d+\/campuslost\/[0-9a-f]{32}\.webp$/);

  const [call] = calls;
  assert.equal(call.url, 'https://api.cloudinary.com/v1_1/demo-cloud/image/upload');
  assert.equal(call.fields.api_key, '111222333');
  assert.match(call.fields.public_id, /^campuslost\/[0-9a-f]{32}$/);
  assert.equal(
    call.fields.signature,
    cloudinarySignature({ public_id: call.fields.public_id, timestamp: call.fields.timestamp }, 'test-secret')
  );
  assert.equal(call.fields.file.type, 'image/webp');
  const meta = await sharp(Buffer.from(await call.fields.file.arrayBuffer())).metadata();
  assert.equal(meta.format, 'webp');
});

test('deleting a stored photo destroys it on Cloudinary; foreign URLs are ignored', async () => {
  const url = 'https://res.cloudinary.com/demo-cloud/image/upload/v1700000000/campuslost/abc123.webp';
  assert.equal(cloudinaryPublicId(url), 'campuslost/abc123');
  assert.equal(cloudinaryPublicId('https://res.cloudinary.com/other/image/upload/v1/campuslost/x.webp'), null);
  assert.equal(cloudinaryPublicId('https://res.cloudinary.com/demo-cloud/image/upload/v1/elsewhere/x.webp'), null);

  calls.length = 0;
  await unlinkUploadedImages([{ path: url }, { path: 'https://example.com/x.webp' }]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.cloudinary.com/v1_1/demo-cloud/image/destroy');
  assert.equal(calls[0].fields.public_id, 'campuslost/abc123');
});

test('a failed upload is a friendly 503 and earlier photos of the request are removed', async () => {
  calls.length = 0;
  let n = 0;
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (url.endsWith('/upload') && n++ === 1) failUploads = true;
    try {
      return await original(url, init);
    } finally {
      failUploads = false;
    }
  };
  try {
    await assert.rejects(processUploadedImages([{ buffer: png }, { buffer: png }]), (err) => {
      assert.equal(err.statusCode, 503);
      return true;
    });
  } finally {
    globalThis.fetch = original;
  }
  const destroyed = calls.filter((c) => c.url.endsWith('/destroy'));
  assert.equal(destroyed.length, 1, 'the first, successful photo is cleaned up');
});

test('bad image data is still a 400', async () => {
  await assert.rejects(processUploadedImages([{ buffer: Buffer.from('not an image') }]), (err) => {
    assert.equal(err.statusCode, 400);
    return true;
  });
});
