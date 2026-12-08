import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';

process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/campuslost_test';

const { default: app } = await import('../src/app.js');
const { Claim } = await import('../src/models/Claim.js');
const { Item } = await import('../src/models/Item.js');
const { Notification } = await import('../src/models/Notification.js');
const { User } = await import('../src/models/User.js');
const { ensureAdminUser } = await import('../src/services/adminBootstrap.js');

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
      if (val === '') cookies.delete(name);
      else cookies.set(name, val);
    }
  }

  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (cookies.size > 0) {
      headers.set('cookie', [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; '));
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
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: res.status, data };
  }

  return { request, cookies };
}

let server;
let baseUrl;
let adminEmail;
let adminPassword;

before(async () => {
  const { env } = await import('../src/config/env.js');
  adminEmail = env.ADMIN_EMAIL;
  adminPassword = env.ADMIN_PASSWORD;

  await mongoose.connect(process.env.MONGO_URI);
  assert.equal(mongoose.connection.name, 'campuslost_test');
  await mongoose.connection.dropDatabase();

  server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api`;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
});

beforeEach(async () => {
  await Promise.all([
    Claim.deleteMany({}),
    Item.deleteMany({}),
    Notification.deleteMany({}),
    User.deleteMany({}),
  ]);
  await ensureAdminUser();
});

async function registerAndLogin(name, emailPrefix) {
  const client = createClient(baseUrl);
  const stamp = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  const email = `${emailPrefix}-${stamp}@campus.edu`;
  const password = 'Password123!';
  const res = await client.request('/auth/register', {
    method: 'POST',
    body: {
      name,
      email,
      password,
      acceptTerms: true,
    },
  });
  assert.equal(res.status, 201, `Register failed: ${JSON.stringify(res.data)}`);
  return { client, user: res.data.user, email, password };
}

async function loginAdmin() {
  const client = createClient(baseUrl);
  const res = await client.request('/auth/admin/login', {
    method: 'POST',
    body: { email: adminEmail, password: adminPassword },
  });
  assert.equal(res.status, 200, `Admin login failed: ${JSON.stringify(res.data)}`);
  return { client, user: res.data.user };
}

async function createFoundItem(client, overrides = {}) {
  const res = await client.request('/items', {
    method: 'POST',
    body: {
      type: 'found',
      title: 'Black leather wallet',
      category: 'wallet',
      description: 'Found leather wallet near library entrance',
      color: 'Black',
      brand: 'Wildcraft',
      zone: 'library',
      floor: 'ground',
      hiddenDetail: 'Two metro cards inside side pocket',
      date: new Date().toISOString(),
      ...overrides,
    },
  });
  assert.equal(res.status, 201, `Create item failed: ${JSON.stringify(res.data)}`);
  return res.data.item;
}

async function submitClaim(client, itemId, overrides = {}) {
  const res = await client.request('/claims', {
    method: 'POST',
    body: {
      item: itemId,
      answers: {
        identifyingDetails: 'Black Wildcraft leather wallet with two metro cards inside',
        whereLost: 'Library ground floor entrance',
        whenLost: 'Today afternoon',
      },
      ...overrides,
    },
  });
  assert.equal(res.status, 201, `Create claim failed: ${JSON.stringify(res.data)}`);
  return res.data.claim;
}

test('1. finder cannot complete a desk-held claim, admin can', async () => {
  const { client: finder } = await registerAndLogin('Rohan Kulkarni', 'finder');
  const { client: claimant } = await registerAndLogin('Ananya Rao', 'claimant');
  const { client: admin } = await loginAdmin();

  const deskItem = await createFoundItem(finder, {
    category: 'umbrella',
    title: 'Blue folding umbrella at desk',
    heldAt: 'at-desk',
  });
  const claim = await submitClaim(claimant, deskItem._id);

  const approveRes = await admin.request(`/claims/${claim._id}/decision`, {
    method: 'POST',
    body: { decision: 'approve', note: 'Matches description' },
  });
  assert.equal(approveRes.status, 200);

  const finderComplete = await finder.request(`/claims/${claim._id}/complete`, {
    method: 'POST',
  });
  assert.equal(finderComplete.status, 403);

  const adminComplete = await admin.request(`/claims/${claim._id}/complete`, {
    method: 'POST',
  });
  assert.equal(adminComplete.status, 200);
  assert.equal(adminComplete.data.claim.status, 'completed');

  const updatedItem = await admin.request(`/items/${deskItem._id}`);
  assert.equal(updatedItem.data.item.status, 'returned');
});

test('2. admins are notified on a desk-item claim', async () => {
  const { client: finder, user: finderUser } = await registerAndLogin('Vikram Shetty', 'finder2');
  const { client: claimant } = await registerAndLogin('Kavya Nair', 'claimant2');
  const { user: adminUser } = await loginAdmin();

  const idCard = await createFoundItem(finder, {
    category: 'id-card',
    title: 'Student ID card near lift',
    zone: 'lift-admin',
    floor: 'ground',
  });
  const claim = await submitClaim(claimant, idCard._id);

  const adminNotifs = await Notification.find({ user: adminUser._id, kind: 'claim' });
  assert.ok(
    adminNotifs.some((n) => n.link === `/admin/claims/${claim._id}`),
    'Expected admin notification linking to /admin/claims/:id'
  );

  const finderNotifs = await Notification.find({ user: finderUser._id, kind: 'claim' });
  assert.ok(
    finderNotifs.some((n) => /Security desk/i.test(n.text)),
    'Expected finder notification to mention Security desk review'
  );
});

test('3. closing an item rejects pending AND approved claims', async () => {
  const { client: finder } = await registerAndLogin('Rohan Finder', 'finder3');
  const { client: claimantA, user: userA } = await registerAndLogin('Claimant One', 'c1');
  const { client: claimantB, user: userB } = await registerAndLogin('Claimant Two', 'c2');

  const umbrella = await createFoundItem(finder, {
    category: 'umbrella',
    title: 'Green umbrella',
    heldAt: 'with-finder',
  });

  const claimA = await submitClaim(claimantA, umbrella._id);
  const claimB = await submitClaim(claimantB, umbrella._id);

  const approveA = await finder.request(`/claims/${claimA._id}/decision`, {
    method: 'POST',
    body: { decision: 'approve', note: 'Approved A' },
  });
  assert.equal(approveA.status, 200);

  const closeRes = await finder.request(`/items/${umbrella._id}/close`, {
    method: 'POST',
  });
  assert.equal(closeRes.status, 200);
  assert.equal(closeRes.data.item.status, 'closed');

  const [freshA, freshB] = await Promise.all([
    Claim.findById(claimA._id),
    Claim.findById(claimB._id),
  ]);
  assert.equal(freshA.status, 'rejected');
  assert.equal(freshA.reviewNote, 'Report was closed');
  assert.equal(freshB.status, 'rejected');
  assert.equal(freshB.reviewNote, 'Report was closed');

  const [notifA, notifB] = await Promise.all([
    Notification.findOne({ user: userA._id, kind: 'decision', link: `/claims/${claimA._id}` }),
    Notification.findOne({ user: userB._id, kind: 'decision', link: `/claims/${claimB._id}` }),
  ]);
  assert.ok(notifA, 'Approved claimant must be notified when report closes');
  assert.ok(notifB, 'Pending claimant must be notified when report closes');
});

test('4. hidden item cannot be claimed', async () => {
  const { client: finder } = await registerAndLogin('Finder Hidden', 'finder4');
  const { client: claimant } = await registerAndLogin('Claimant Hidden', 'claimant4');
  const { client: admin } = await loginAdmin();

  const item = await createFoundItem(finder, {
    category: 'calculator',
    title: 'Casio fx-991EX calculator',
    heldAt: 'with-finder',
  });

  const hideRes = await admin.request(`/admin/items/${item._id}/hide`, {
    method: 'PATCH',
    body: { isHidden: true },
  });
  assert.equal(hideRes.status, 200);

  const claimAttempt = await claimant.request('/claims', {
    method: 'POST',
    body: {
      item: item._id,
      answers: {
        identifyingDetails: 'Has my initials MK on the back sliding cover',
        whereLost: 'Library',
        whenLost: 'Yesterday',
      },
    },
  });
  assert.equal(claimAttempt.status, 404);
});

test('5. public status filter ignores closed', async () => {
  const { client: finder } = await registerAndLogin('Finder Public', 'finder5');
  const anon = createClient(baseUrl);

  const item = await createFoundItem(finder, {
    category: 'water-bottle',
    title: 'Steel Milton flask',
    heldAt: 'with-finder',
  });
  await finder.request(`/items/${item._id}/close`, { method: 'POST' });

  const openItem = await createFoundItem(finder, {
    category: 'water-bottle',
    title: 'Green bottle still open',
    heldAt: 'with-finder',
  });

  const publicRes = await anon.request('/items?status=closed');
  assert.equal(publicRes.status, 200);
  const statuses = publicRes.data.items.map((i) => i.status);
  assert.equal(statuses.includes('closed'), false);
  assert.ok(publicRes.data.items.some((i) => i._id === openItem._id));
});

test('6. sensitive item hides color/brand/description and reporter last name from strangers', async () => {
  const { client: finder } = await registerAndLogin('Ananya Rao', 'finder6');
  const { client: stranger } = await registerAndLogin('Other Student', 'stranger6');
  const anon = createClient(baseUrl);

  const wallet = await createFoundItem(finder, {
    category: 'wallet',
    title: 'Brown leather wallet',
    description: 'Contains college library pass and metro card',
    color: 'Brown',
    brand: 'Woodland',
  });

  const anonView = await anon.request(`/items/${wallet._id}`);
  assert.equal(anonView.status, 200);
  assert.equal(anonView.data.item.detailsHidden, true);
  assert.equal(anonView.data.item.color, '');
  assert.equal(anonView.data.item.brand, '');
  assert.equal(anonView.data.item.description, '');
  assert.equal(anonView.data.item.reporter.name, 'Ananya R.');

  const strangerView = await stranger.request(`/items/${wallet._id}`);
  assert.equal(strangerView.data.item.detailsHidden, true);
  assert.equal(strangerView.data.item.reporter.name, 'Ananya R.');

  const ownerView = await finder.request(`/items/${wallet._id}`);
  assert.equal(ownerView.data.item.detailsHidden, false);
  assert.equal(ownerView.data.item.color, 'Brown');
  assert.equal(ownerView.data.item.brand, 'Woodland');
  assert.equal(ownerView.data.item.description, 'Contains college library pass and metro card');
  assert.equal(ownerView.data.item.reporter.name, 'Ananya Rao');
});

test('7. approving the same claim twice returns 409', async () => {
  const { client: finder } = await registerAndLogin('Finder Double', 'finder7');
  const { client: claimant } = await registerAndLogin('Claimant Double', 'claimant7');

  const umbrella = await createFoundItem(finder, {
    category: 'umbrella',
    title: 'Red folding umbrella',
    heldAt: 'with-finder',
  });
  const claim = await submitClaim(claimant, umbrella._id);

  const first = await finder.request(`/claims/${claim._id}/decision`, {
    method: 'POST',
    body: { decision: 'approve', note: 'Matches handle mark' },
  });
  assert.equal(first.status, 200);

  const second = await finder.request(`/claims/${claim._id}/decision`, {
    method: 'POST',
    body: { decision: 'approve', note: 'Trying again' },
  });
  assert.equal(second.status, 409);
});

test('8. /api/auth/me returns 200 {user:null} when logged out', async () => {
  const anon = createClient(baseUrl);
  const res = await anon.request('/auth/me');
  assert.equal(res.status, 200);
  assert.deepEqual(res.data, { user: null });
});

test('9. GET /api/health returns 200 with ok and db', async () => {
  const anon = createClient(baseUrl);
  const res = await anon.request('/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.data, { ok: true, db: true });
});

test('10. DELETE /api/auth/me requires current password (400 missing, 401 wrong, 200 valid)', async () => {
  const student = await registerAndLogin('DeletePass', 'deletepass');

  const missing = await student.client.request('/auth/me', {
    method: 'DELETE',
    body: {},
  });
  assert.equal(missing.status, 400);

  const wrong = await student.client.request('/auth/me', {
    method: 'DELETE',
    body: { password: 'WrongPassword!' },
  });
  assert.equal(wrong.status, 401);

  const valid = await student.client.request('/auth/me', {
    method: 'DELETE',
    body: { password: student.password },
  });
  assert.equal(valid.status, 200);

  const after = await student.client.request('/auth/me');
  assert.equal(after.status, 200);
  assert.deepEqual(after.data, { user: null });
});

test('11. admin cannot promote user role to admin', async () => {
  const student = await registerAndLogin('NoAdminRole', 'noadminrole');
  const admin = await loginAdmin();

  const res = await admin.client.request(`/admin/users/${student.user._id}`, {
    method: 'PATCH',
    body: { role: 'admin' },
  });
  assert.equal(res.status, 400);
});

test('12. password reset increments tokenVersion and invalidates existing sessions', async () => {
  const student = await registerAndLogin('TokenVer', 'tokenver');
  const crypto = await import('crypto');
  const rawToken = 'test-reset-token-value-1234567890';
  const hash = crypto.createHash('sha256').update(rawToken).digest('hex');

  await User.updateOne(
    { _id: student.user._id },
    { $set: { resetTokenHash: hash, resetTokenExpires: new Date(Date.now() + 10 * 60 * 1000) } }
  );

  const resetRes = await createClient(baseUrl).request('/auth/reset-password', {
    method: 'POST',
    body: { token: rawToken, password: 'NewPassword123!' },
  });
  assert.equal(resetRes.status, 200);

  const staleMe = await student.client.request('/auth/me');
  assert.deepEqual(staleMe.data, { user: null });
});

test('13. invalid JSON returns 400 friendly message', async () => {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"email":',
  });
  const data = await res.json();
  assert.equal(res.status, 400);
  assert.equal(data.error?.message, 'Request body is not valid JSON');
});
