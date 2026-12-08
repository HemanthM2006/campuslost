import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';

function createClient(baseUrl) {
  const cookies = new Map();

  function updateCookies(res) {
    const setCookies =
      typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(';');
      const eqIdx = pair.indexOf('=');
      if (eqIdx === -1) continue;
      const name = pair.slice(0, eqIdx).trim();
      const val = pair.slice(eqIdx + 1).trim();
      if (val === '') {
        cookies.delete(name);
      } else {
        cookies.set(name, val);
      }
    }
  }

  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (cookies.size > 0) {
      const cookieHeader = [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
      headers.set('cookie', cookieHeader);
    }
    if (options.body && !(options.body instanceof FormData) && !headers.has('content-type')) {
      headers.set('content-type', 'application/json');
    }

    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      body:
        options.body && !(options.body instanceof FormData) && typeof options.body !== 'string'
          ? JSON.stringify(options.body)
          : options.body,
    });
    updateCookies(res);

    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    return { status: res.status, data: json };
  }

  return { request };
}

async function run() {
  await mongoose.connect(env.MONGO_URI);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;
  console.log(`Smoke server listening at ${baseUrl}`);
  const uploadedPaths = [];
  const createdItemIds = [];
  const createdClaimIds = [];
  const stamp = Date.now();
  const smokeEmails = [`smoke-lost-${stamp}@campus.edu`, `smoke-found-${stamp}@campus.edu`];

  try {
    const user1 = createClient(baseUrl);
    const user2 = createClient(baseUrl);
    const anon = createClient(baseUrl);

    // a. Register two users
    const reg1 = await user1.request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Smoke Lost User',
        email: `smoke-lost-${stamp}@campus.edu`,
        password: 'Password123!',
        acceptTerms: true,
      },
    });
    assert.equal(reg1.status, 201, `Register user1 failed: ${JSON.stringify(reg1.data)}`);

    const reg2 = await user2.request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Smoke Found User',
        email: `smoke-found-${stamp}@campus.edu`,
        password: 'Password123!',
        acceptTerms: true,
      },
    });
    assert.equal(reg2.status, 201, `Register user2 failed: ${JSON.stringify(reg2.data)}`);
    console.log('a. Registered two users successfully');

    // b. Create a lost item (Library, 3rd floor) and a matching found item (Library, 3rd floor)
    const nowIso = new Date().toISOString();
    const lostRes = await user1.request('/items', {
      method: 'POST',
      body: {
        type: 'lost',
        title: 'Casio black scientific calculator',
        category: 'calculator',
        description: 'Left my Casio fx-991EX calculator on the Library 3rd floor study table',
        color: 'Black',
        brand: 'Casio',
        zone: 'library',
        floor: '3',
        date: nowIso,
      },
    });
    assert.equal(lostRes.status, 201, `Create lost item failed: ${JSON.stringify(lostRes.data)}`);
    const lostItem = lostRes.data.item;
    createdItemIds.push(lostItem._id);

    const foundRes = await user2.request('/items', {
      method: 'POST',
      body: {
        type: 'found',
        title: 'Casio fx-991EX calculator',
        category: 'calculator',
        description: 'Found a black Casio calculator on a Library 3rd floor study table',
        color: 'Black',
        brand: 'Casio',
        zone: 'library',
        floor: '3',
        hiddenDetail: 'Initials MK scratched on the sliding cover',
        date: nowIso,
      },
    });
    assert.equal(foundRes.status, 201, `Create found item failed: ${JSON.stringify(foundRes.data)}`);
    const foundItem = foundRes.data.item;
    createdItemIds.push(foundItem._id);
    console.log(`b. Created lost (${lostItem.refCode}) and matching found (${foundItem.refCode}) items`);

    // c. Confirm the match shows in /matches/mine
    const matchesRes = await user1.request('/matches/mine');
    assert.equal(matchesRes.status, 200);
    const match = matchesRes.data.matches.find(
      (m) => m.lostItem._id === lostItem._id && m.foundItem._id === foundItem._id
    );
    assert.ok(match, 'Expected match to appear in /matches/mine');
    assert.ok(match.score >= 50, `Expected score >= 50, got ${match.score}`);
    console.log(`c. Confirmed match in /matches/mine with score ${match.score}%`);

    // d. Open a claim, approve it, complete it
    const claimRes = await user1.request('/claims', {
      method: 'POST',
      body: {
        item: foundItem._id,
        lostItem: lostItem._id,
        answers: {
          identifyingDetails: 'Initials MK scratched on the back cover',
          whereLost: 'Library 3rd floor study table',
          whenLost: 'Today morning',
        },
      },
    });
    assert.equal(claimRes.status, 201, `Create claim failed: ${JSON.stringify(claimRes.data)}`);
    const claimId = claimRes.data.claim._id;
    createdClaimIds.push(claimId);

    const approveRes = await user2.request(`/claims/${claimId}/decision`, {
      method: 'POST',
      body: { decision: 'approve', note: 'Verified cover initials' },
    });
    assert.equal(approveRes.status, 200, `Approve failed: ${JSON.stringify(approveRes.data)}`);
    assert.equal(approveRes.data.claim.status, 'approved');

    const completeRes = await user2.request(`/claims/${claimId}/complete`, {
      method: 'POST',
    });
    assert.equal(completeRes.status, 200, `Complete failed: ${JSON.stringify(completeRes.data)}`);
    assert.equal(completeRes.data.claim.status, 'completed');
    console.log('d. Opened, approved, and completed claim');

    // e. Assert both items are returned
    const checkLost = await user1.request(`/items/${lostItem._id}`);
    const checkFound = await user2.request(`/items/${foundItem._id}`);
    assert.equal(checkLost.data.item.status, 'returned');
    assert.equal(checkFound.data.item.status, 'returned');
    console.log('e. Confirmed both lost and found items have status "returned"');

    // f. Confirm outdoor zone + floor is rejected with 400
    const badZoneRes = await user1.request('/items', {
      method: 'POST',
      body: {
        type: 'lost',
        title: 'Test outdoor with floor',
        category: 'umbrella',
        description: 'Testing outdoor floor validation rule',
        zone: 'quadrangle',
        floor: '1',
        date: nowIso,
      },
    });
    assert.equal(badZoneRes.status, 400, `Expected 400, got ${badZoneRes.status}`);
    assert.ok(badZoneRes.data.error?.fields?.floor, 'Expected floor validation error');
    console.log('f. Confirmed outdoor zone + floor rejected with 400');

    // g. Confirm sensitive item with image hides images & hiddenDetail from anonymous GET /items
    const pngBytes = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );
    const form = new FormData();
    form.append('type', 'found');
    form.append('title', 'Smoke test student ID card');
    form.append('category', 'id-card');
    form.append('description', 'Found near the admin lift ground floor');
    form.append('zone', 'lift-admin');
    form.append('floor', 'ground');
    form.append('hiddenDetail', 'USN 1AT99CS999');
    form.append('date', nowIso);
    form.append('images', new Blob([pngBytes], { type: 'image/png' }), 'id.png');

    const sensitiveRes = await user2.request('/items', {
      method: 'POST',
      body: form,
    });
    assert.equal(sensitiveRes.status, 201, `Create sensitive item failed: ${JSON.stringify(sensitiveRes.data)}`);
    createdItemIds.push(sensitiveRes.data.item._id);
    assert.equal(sensitiveRes.data.item.isSensitive, true);
    assert.equal(sensitiveRes.data.item.heldAt, 'at-desk');
    assert.equal(sensitiveRes.data.item.images.length, 1);
    assert.ok(sensitiveRes.data.item.images[0].path.endsWith('.webp'));
    uploadedPaths.push(
      path.join(env.SERVER_ROOT, sensitiveRes.data.item.images[0].path.replace(/^\//, ''))
    );

    const publicList = await anon.request('/items?limit=30');
    assert.equal(publicList.status, 200);
    const anonSensitive = publicList.data.items.find((i) => i._id === sensitiveRes.data.item._id);
    assert.ok(anonSensitive, 'Expected sensitive item in public list');
    assert.deepEqual(anonSensitive.images, []);
    assert.equal(anonSensitive.imagesHidden, true);

    for (const item of publicList.data.items) {
      assert.equal('hiddenDetail' in item, false, `hiddenDetail leaked on ${item.refCode}`);
      if (item.isSensitive) {
        assert.deepEqual(item.images, []);
        assert.equal(item.imagesHidden, true);
      }
    }
    console.log('g. Confirmed GET /items omits hiddenDetail and hides sensitive images from anonymous users');

    console.log('\nALL SMOKE CHECKS PASSED');
  } finally {
    for (const filePath of uploadedPaths) {
      await fs.unlink(filePath).catch(() => {});
    }
    const db = mongoose.connection.db;
    if (db) {
      const itemObjIds = createdItemIds
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
        .map((id) => new mongoose.Types.ObjectId(id));
      const claimObjIds = createdClaimIds
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
        .map((id) => new mongoose.Types.ObjectId(id));
      if (itemObjIds.length > 0) {
        await db.collection('matches').deleteMany({
          $or: [{ lostItem: { $in: itemObjIds } }, { foundItem: { $in: itemObjIds } }],
        });
        await db.collection('notifications').deleteMany({ item: { $in: itemObjIds } });
        await db.collection('items').deleteMany({ _id: { $in: itemObjIds } });
      }
      if (claimObjIds.length > 0) {
        await db.collection('claims').deleteMany({ _id: { $in: claimObjIds } });
      }
      await db.collection('users').deleteMany({ email: { $in: smokeEmails } });
    }
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('Smoke test failed:', err);
  process.exit(1);
});
