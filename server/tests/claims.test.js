import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';

process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/campuslost_test';

const { default: app } = await import('../src/app.js');
const { Claim } = await import('../src/models/Claim.js');
const { Item } = await import('../src/models/Item.js');
const { Match } = await import('../src/models/Match.js');
const { Notification } = await import('../src/models/Notification.js');
const { User } = await import('../src/models/User.js');
const { ensureAdminUser } = await import('../src/services/adminBootstrap.js');
const { findMatchesFor } = await import('../src/services/matchService.js');
const {
  clearEmailCooldowns,
  createNotification,
  dispatchNotificationEmails,
  setEmailNotificationSender,
} = await import('../src/services/notify.js');
const { serializeItem } = await import('../src/utils/serialize.js');

let clientCounter = 10;

function createClient(baseUrl) {
  const cookies = new Map();
  clientCounter += 1;
  const syntheticIp = `198.51.100.${(clientCounter % 240) + 1}`;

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
    if (!headers.has('x-forwarded-for')) {
      headers.set('x-forwarded-for', syntheticIp);
    }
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
    Match.deleteMany({}),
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
  assert.equal(anonView.data.item.imagesHidden, false);
  assert.equal(anonView.data.item.color, '');
  assert.equal(anonView.data.item.brand, '');
  assert.equal(anonView.data.item.description, '');
  assert.equal(anonView.data.item.reporter.name, 'Ananya R.');

  const serializedWithPhoto = serializeItem(
    {
      _id: '507f1f77bcf86cd799439011',
      type: 'found',
      isSensitive: true,
      category: 'wallet',
      zone: 'library',
      title: 'Leather wallet',
      images: [{ path: '/uploads/wallet.jpg', alt: 'Wallet photo' }],
    },
    null
  );
  assert.equal(serializedWithPhoto.imagesHidden, true);
  assert.deepEqual(serializedWithPhoto.images, []);

  const strangerView = await stranger.request(`/items/${wallet._id}`);
  assert.equal(strangerView.data.item.detailsHidden, true);
  assert.equal(strangerView.data.item.reporter.name, 'Ananya R.');
  assert.equal('approvedClaim' in strangerView.data.item, false);
  assert.equal('isHidden' in strangerView.data.item, false);
  assert.equal('isDemo' in strangerView.data.item, false);
  assert.equal('__v' in strangerView.data.item, false);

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

test('10. DELETE /api/auth/me requires current password (400 missing, 400 wrong keeps session, 200 valid)', async () => {
  const student = await registerAndLogin('DeletePass', 'deletepass');

  const missing = await student.client.request('/auth/me', {
    method: 'DELETE',
    body: {},
  });
  assert.equal(missing.status, 400);
  assert.equal(missing.data.error?.fields?.password, 'Current password is required');

  const wrong = await student.client.request('/auth/me', {
    method: 'DELETE',
    body: { password: 'WrongPassword!' },
  });
  assert.equal(wrong.status, 400);
  assert.equal(wrong.data.error?.fields?.password, 'Current password is incorrect');

  const stillLoggedIn = await student.client.request('/auth/me');
  assert.equal(stillLoggedIn.status, 200);
  assert.equal(stillLoggedIn.data.user?._id, student.user._id);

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

test('14. sensitive lost item shows details to strangers while sensitive found item hides them', async () => {
  const { client: owner } = await registerAndLogin('Lost Owner', 'lostowner14');
  const anon = createClient(baseUrl);

  const lostRes = await owner.request('/items', {
    method: 'POST',
    body: {
      type: 'lost',
      title: 'Brown stitched wallet',
      category: 'wallet',
      description: 'Has my gym pass and library card inside',
      color: 'Brown',
      brand: 'Fossil',
      zone: 'canteen',
      floor: 'ground',
      date: new Date().toISOString(),
    },
  });
  assert.equal(lostRes.status, 201);

  const view = await anon.request(`/items/${lostRes.data.item._id}`);
  assert.equal(view.status, 200);
  assert.equal(view.data.item.detailsHidden, false);
  assert.equal(view.data.item.imagesHidden, false);
  assert.equal(view.data.item.color, 'Brown');
  assert.equal(view.data.item.brand, 'Fossil');
  assert.equal(view.data.item.description, 'Has my gym pass and library card inside');
});

test('15. listItems clamps page > pages to last page', async () => {
  const { client: owner } = await registerAndLogin('Pager User', 'pager15');
  const anon = createClient(baseUrl);

  await createFoundItem(owner, {
    category: 'umbrella',
    title: 'Pager umbrella one',
    heldAt: 'with-finder',
  });
  await createFoundItem(owner, {
    category: 'umbrella',
    title: 'Pager umbrella two',
    heldAt: 'with-finder',
  });
  await createFoundItem(owner, {
    category: 'umbrella',
    title: 'Pager umbrella three',
    heldAt: 'with-finder',
  });

  const res = await anon.request('/items?limit=2&page=99');
  assert.equal(res.status, 200);
  assert.equal(res.data.page, res.data.pages);
  assert.equal(res.data.pages, 2);
  assert.equal(res.data.items.length, 1);
});

test('16. search supports zone location, partial words, and hides sensitive found brand/description', async () => {
  const { client: finder } = await registerAndLogin('Search Finder', 'finder16');
  const { client: loser } = await registerAndLogin('Search Loser', 'loser16');
  const { client: admin } = await loginAdmin();
  const anon = createClient(baseUrl);

  const umbrella = await createFoundItem(finder, {
    category: 'umbrella',
    title: 'Black folding Decathlon umbrella',
    description: 'Left beside notice board',
    brand: 'Decathlon',
    color: 'Black',
    zone: 'library',
    floor: '1',
    heldAt: 'with-finder',
  });

  const foundWallet = await createFoundItem(finder, {
    category: 'wallet',
    title: 'Slim leather bifold',
    description: 'Sticker inside flap',
    brand: 'SecretBrand',
    color: 'Burgundy',
    zone: 'canteen',
    floor: 'ground',
  });

  const lostWalletRes = await loser.request('/items', {
    method: 'POST',
    body: {
      type: 'lost',
      title: 'Lost tan cardholder',
      category: 'wallet',
      description: 'Lost near staircase',
      brand: 'VisibleBrand',
      color: 'Tan',
      zone: 'quadrangle',
      date: new Date().toISOString(),
    },
  });
  assert.equal(lostWalletRes.status, 201);

  // Zone location match ("library")
  const libRes = await anon.request('/items?q=library');
  assert.equal(libRes.status, 200);
  assert.ok(libRes.data.items.some((i) => i._id === umbrella._id));

  // Partial word match ("umbrel")
  const partialRes = await anon.request('/items?q=umbrel');
  assert.equal(partialRes.status, 200);
  assert.ok(partialRes.data.items.some((i) => i._id === umbrella._id));

  // Short (< 4 chars) query match ("umb")
  const shortRes = await anon.request('/items?q=umb');
  assert.equal(shortRes.status, 200);
  assert.ok(shortRes.data.items.some((i) => i._id === umbrella._id));

  // Stranger cannot find sensitive found wallet via hidden brand ("SecretBrand") or real title ("bifold")
  const brandAnonRes = await anon.request('/items?q=SecretBrand');
  assert.equal(brandAnonRes.status, 200);
  assert.equal(brandAnonRes.data.items.some((i) => i._id === foundWallet._id), false);
  const titleAnonRes = await anon.request('/items?q=bifold');
  assert.equal(titleAnonRes.data.items.some((i) => i._id === foundWallet._id), false);

  // Stranger CAN find sensitive found wallet via category label ("wallet"), zone ("canteen"), or refCode
  const categoryAnonRes = await anon.request('/items?q=wallet');
  assert.ok(categoryAnonRes.data.items.some((i) => i._id === foundWallet._id));
  const zoneAnonRes = await anon.request('/items?q=canteen');
  assert.ok(zoneAnonRes.data.items.some((i) => i._id === foundWallet._id));
  const refAnonRes = await anon.request(`/items?q=${encodeURIComponent(foundWallet.refCode)}`);
  assert.ok(refAnonRes.data.items.some((i) => i._id === foundWallet._id));

  // Stranger CAN find sensitive LOST wallet via brand ("VisibleBrand")
  const lostBrandAnonRes = await anon.request('/items?q=VisibleBrand');
  assert.ok(lostBrandAnonRes.data.items.some((i) => i._id === lostWalletRes.data.item._id));

  // Owner and admin CAN find sensitive found wallet via hidden brand ("SecretBrand")
  const brandOwnerRes = await finder.request('/items?q=SecretBrand');
  assert.ok(brandOwnerRes.data.items.some((i) => i._id === foundWallet._id));
  const brandAdminRes = await admin.request('/items?q=SecretBrand');
  assert.ok(brandAdminRes.data.items.some((i) => i._id === foundWallet._id));
});

test('claim without lostItem auto-links unique active Match and marks lost item returned on completion', async () => {
  const finder = await registerAndLogin('Finder Bottle', 'finder-bottle');
  const loser = await registerAndLogin('Owner Bottle', 'owner-bottle');

  const lostRes = await loser.client.request('/items', {
    method: 'POST',
    body: {
      type: 'lost',
      title: 'Blue Milton steel water bottle',
      category: 'water-bottle',
      description: 'Steel bottle with blue cap left in library',
      color: 'Blue',
      brand: 'Milton',
      zone: 'library',
      floor: 'ground',
      date: new Date().toISOString(),
    },
  });
  assert.equal(lostRes.status, 201);
  const lostItem = lostRes.data.item;

  const foundItem = await createFoundItem(finder.client, {
    type: 'found',
    title: 'Blue Milton steel water bottle',
    category: 'water-bottle',
    description: 'Steel bottle with blue cap found on desk',
    color: 'Blue',
    brand: 'Milton',
    zone: 'library',
    floor: 'ground',
    heldAt: 'with-finder',
  });

  // Match notifications mention both lost and found item titles
  const loserNotifsAfterMatch = await Notification.find({
    user: loser.user._id,
    kind: 'match',
  }).lean();
  assert.ok(
    loserNotifsAfterMatch.some(
      (n) =>
        n.text.includes(`found report "${foundItem.title}"`) &&
        n.text.includes(`for your lost "${lostItem.title}"`)
    )
  );
  const finderNotifsAfterMatch = await Notification.find({
    user: finder.user._id,
    kind: 'match',
  }).lean();
  assert.ok(
    finderNotifsAfterMatch.some(
      (n) =>
        n.text.includes(`lost report "${lostItem.title}"`) &&
        n.text.includes(`for the "${foundItem.title}" you reported`)
    )
  );

  // Submit claim WITHOUT lostItem; server auto-links the unique matched lost item
  const claim = await submitClaim(loser.client, foundItem._id);
  const linkedId = claim.lostItem?._id || claim.lostItem;
  assert.equal(String(linkedId), lostItem._id);

  const approveRes = await finder.client.request(`/claims/${claim._id}/decision`, {
    method: 'POST',
    body: { decision: 'approve' },
  });
  assert.equal(approveRes.status, 200);
  const claimantClaimView = await loser.client.request(`/claims/${claim._id}`);
  assert.match(claimantClaimView.data.claim.handoverCode, /^\d{4}$/);

  const completeRes = await finder.client.request(`/claims/${claim._id}/complete`, {
    method: 'POST',
    body: { code: claimantClaimView.data.claim.handoverCode },
  });
  assert.equal(completeRes.status, 200);

  const updatedLost = await Item.findById(lostItem._id).lean();
  assert.equal(updatedLost.status, 'returned');

  const completionNotifs = await Notification.find({
    user: loser.user._id,
    kind: 'decision',
    link: `/claims/${claim._id}`,
  }).lean();
  assert.ok(
    completionNotifs.some((n) =>
      n.text.includes(`If this was your lost report ${lostItem.title}, it is now closed.`)
    )
  );

  // Non-linked claim completion does NOT mention closing a lost report
  const unmatchedFound = await createFoundItem(finder.client, {
    title: 'Green notebook',
    category: 'books-notes',
    description: 'Spiral notebook',
    color: 'Green',
    brand: 'Classmate',
    zone: 'canteen',
    heldAt: 'with-finder',
  });
  const unlinkedClaim = await submitClaim(loser.client, unmatchedFound._id);
  assert.equal(unlinkedClaim.lostItem, null);
  await finder.client.request(`/claims/${unlinkedClaim._id}/decision`, {
    method: 'POST',
    body: { decision: 'approve' },
  });
  const unlinkedClaimView = await loser.client.request(`/claims/${unlinkedClaim._id}`);
  const unlinkedComplete = await finder.client.request(`/claims/${unlinkedClaim._id}/complete`, {
    method: 'POST',
    body: { code: unlinkedClaimView.data.claim.handoverCode },
  });
  assert.equal(unlinkedComplete.status, 200);
  const unlinkedNotifs = await Notification.find({
    user: loser.user._id,
    kind: 'decision',
    link: `/claims/${unlinkedClaim._id}`,
  }).lean();
  const completionUnlinked = unlinkedNotifs.filter((n) =>
    n.text.includes('Handover complete:')
  );
  assert.equal(completionUnlinked.length, 1);
  assert.equal(completionUnlinked[0].text.includes('If this was your lost report'), false);
});

test('forLost links found report to open lost item and ignores invalid forLost targets', async () => {
  const admin = await loginAdmin();
  const loser = await registerAndLogin('Lost Reporter', 'forlost-loser');
  const finder = await registerAndLogin('Kind Finder', 'forlost-finder');

  const openLostRes = await loser.client.request('/items', {
    method: 'POST',
    body: {
      type: 'lost',
      title: 'Silver Casio wristwatch',
      category: 'watch-jewellery',
      description: 'Dropped near bench',
      color: 'Silver',
      brand: 'Casio',
      zone: 'library',
      date: new Date().toISOString(),
    },
  });
  assert.equal(openLostRes.status, 201);
  const openLost = openLostRes.data.item;

  // Low-overlap found item with forLost still creates a finder-reported Match and notifies owner
  const foundForLost = await createFoundItem(finder.client, {
    type: 'found',
    title: 'Found metallic item',
    category: 'other',
    description: 'Picked up near bench',
    color: 'Grey',
    brand: '',
    zone: 'quadrangle',
    floor: '',
    forLost: openLost._id,
    heldAt: 'with-finder',
  });

  const matchDoc = await Match.findOne({ lostItem: openLost._id, foundItem: foundForLost._id }).lean();
  assert.ok(matchDoc);
  assert.equal(matchDoc.source, 'finder-reported');

  const updatedLost = await Item.findById(openLost._id).lean();
  const updatedFound = await Item.findById(foundForLost._id).lean();
  assert.equal(updatedLost.status, 'matched');
  assert.equal(updatedFound.status, 'matched');

  const ownerNotifs = await Notification.find({
    user: loser.user._id,
    link: `/items/${foundForLost._id}`,
  }).lean();
  assert.equal(ownerNotifs.length, 1);
  assert.ok(ownerNotifs[0].text.includes(`Someone reported finding your "${openLost.title}"`));

  // Running findMatchesFor again does not delete finder-reported Match or duplicate notification
  await findMatchesFor(updatedFound);
  const matchAfter = await Match.find({ lostItem: openLost._id, foundItem: foundForLost._id }).lean();
  assert.equal(matchAfter.length, 1);
  assert.equal(matchAfter[0].source, 'finder-reported');
  const ownerNotifsAfter = await Notification.find({
    user: loser.user._id,
    link: `/items/${foundForLost._id}`,
  }).lean();
  assert.equal(ownerNotifsAfter.length, 1);

  // Own lost item as forLost is ignored
  const selfFound = await createFoundItem(loser.client, {
    title: 'Another metallic item',
    category: 'other',
    description: 'Self report test',
    zone: 'quadrangle',
    floor: '',
    forLost: openLost._id,
  });
  assert.equal(
    await Match.findOne({ lostItem: openLost._id, foundItem: selfFound._id }),
    null
  );

  // Closed lost item as forLost is ignored
  const closedLostRes = await loser.client.request('/items', {
    method: 'POST',
    body: {
      type: 'lost',
      title: 'Closed lost scarf',
      category: 'clothing',
      description: 'Red wool scarf',
      zone: 'front-gate',
      date: new Date().toISOString(),
    },
  });
  const closedLost = closedLostRes.data.item;
  await loser.client.request(`/items/${closedLost._id}/close`, { method: 'POST' });
  const forClosed = await createFoundItem(finder.client, {
    title: 'Random item for closed',
    category: 'other',
    zone: 'back-gate',
    floor: '',
    forLost: closedLost._id,
  });
  assert.equal(await Match.findOne({ lostItem: closedLost._id, foundItem: forClosed._id }), null);

  // Hidden lost item as forLost is ignored
  const hiddenLostRes = await loser.client.request('/items', {
    method: 'POST',
    body: {
      type: 'lost',
      title: 'Hidden lost item',
      category: 'other',
      description: 'Test hidden',
      zone: 'canteen',
      date: new Date().toISOString(),
    },
  });
  const hiddenLost = hiddenLostRes.data.item;
  await admin.client.request(`/admin/items/${hiddenLost._id}/hide`, {
    method: 'PATCH',
    body: { isHidden: true },
  });
  const forHidden = await createFoundItem(finder.client, {
    title: 'Calculus textbook',
    category: 'books-notes',
    description: 'Hardcover maths book',
    zone: 'back-gate',
    floor: '',
    forLost: hiddenLost._id,
  });
  assert.equal(await Match.findOne({ lostItem: hiddenLost._id, foundItem: forHidden._id }), null);

  // Found item as forLost is ignored
  const forFound = await createFoundItem(finder.client, {
    title: 'Random item for found',
    category: 'other',
    zone: 'back-gate',
    floor: '',
    forLost: foundForLost._id,
  });
  assert.equal(await Match.findOne({ lostItem: foundForLost._id, foundItem: forFound._id }), null);
});

test('sensitive found item hides real title in API, search, and non-finder notifications', async () => {
  const { client: admin } = await loginAdmin();
  const { client: loser, user: loserUser } = await registerAndLogin('Wallet Owner', 'title-loser');
  const { client: finder, user: finderUser } = await registerAndLogin('Wallet Finder', 'title-finder');
  const anon = createClient(baseUrl);

  const lostRes = await loser.request('/items', {
    method: 'POST',
    body: {
      type: 'lost',
      title: 'Lost brown leather wallet',
      category: 'wallet',
      description: 'Leather bi-fold wallet lost in seminar hall',
      color: 'Brown',
      zone: 'seminar-hall',
      floor: '1',
      date: new Date().toISOString(),
    },
  });
  assert.equal(lostRes.status, 201);
  const lostWallet = lostRes.data.item;

  const foundWallet = await createFoundItem(finder, {
    category: 'wallet',
    title: 'Brown leather bi-fold wallet',
    description: 'Brown leather bi-fold wallet with college ID inside',
    color: 'Brown',
    brand: 'Woodland',
    zone: 'seminar-hall',
    floor: '1',
  });

  // Stranger gets generated title; owner and admin get real title
  const anonItemRes = await anon.request(`/items/${foundWallet._id}`);
  assert.equal(anonItemRes.status, 200);
  assert.equal(anonItemRes.data.item.title, 'Wallet found at Seminar hall');
  assert.equal(anonItemRes.data.item.detailsHidden, true);

  const ownerItemRes = await finder.request(`/items/${foundWallet._id}`);
  assert.equal(ownerItemRes.data.item.title, 'Brown leather bi-fold wallet');

  const adminItemRes = await admin.request(`/items/${foundWallet._id}`);
  assert.equal(adminItemRes.data.item.title, 'Brown leather bi-fold wallet');

  // Stranger cannot search sensitive found wallet by "leather" or "brown"
  for (const term of ['leather', 'brown']) {
    const res = await anon.request(`/items?q=${term}`);
    assert.equal(res.status, 200);
    assert.equal(
      res.data.items.some((i) => i._id === foundWallet._id),
      false,
      `Found wallet leaked on query "${term}"`
    );
  }

  // Match notifications: lost owner gets generated title, finder gets real title
  const loserMatchNotifs = await Notification.find({ user: loserUser._id, kind: 'match' }).lean();
  assert.ok(
    loserMatchNotifs.some(
      (n) =>
        n.text.includes('Wallet found at Seminar hall') &&
        !n.text.includes('Brown leather bi-fold wallet')
    )
  );
  const finderMatchNotifs = await Notification.find({ user: finderUser._id, kind: 'match' }).lean();
  assert.ok(finderMatchNotifs.some((n) => n.text.includes('Brown leather bi-fold wallet')));

  // Claim decision notification to claimant also uses generated title
  const claim = await submitClaim(loser, foundWallet._id);
  const approveRes = await admin.request(`/claims/${claim._id}/decision`, {
    method: 'POST',
    body: { decision: 'approve' },
  });
  assert.equal(approveRes.status, 200);

  const decisionNotif = await Notification.findOne({
    user: loserUser._id,
    kind: 'decision',
    link: `/claims/${claim._id}`,
  }).lean();
  assert.ok(decisionNotif);
  assert.ok(decisionNotif.text.includes('Wallet found at Seminar hall'));
  assert.equal(decisionNotif.text.includes('Brown leather bi-fold wallet'), false);
});

test('getMyMatches excludes matches with closed, returned, expired items or claimed status', async () => {
  const { client: loser } = await registerAndLogin('Match Loser', 'match-loser');
  const { client: finder } = await registerAndLogin('Match Finder', 'match-finder');

  const createPair = async (title) => {
    const lostRes = await loser.request('/items', {
      method: 'POST',
      body: {
        type: 'lost',
        title,
        category: 'umbrella',
        description: `Lost ${title} near library`,
        zone: 'library',
        floor: '1',
        date: new Date().toISOString(),
      },
    });
    assert.equal(lostRes.status, 201);
    const found = await createFoundItem(finder, {
      type: 'found',
      title,
      category: 'umbrella',
      description: `Found ${title} near library`,
      zone: 'library',
      floor: '1',
      heldAt: 'with-finder',
    });
    return { lost: lostRes.data.item, found };
  };

  const active = await createPair('Black folding Decathlon umbrella');
  const closedPair = await createPair('Red folding Decathlon umbrella');
  const claimedStatusPair = await createPair('Navy folding Decathlon umbrella');

  await loser.request(`/items/${closedPair.lost._id}/close`, { method: 'POST' });
  await Match.updateOne(
    { lostItem: claimedStatusPair.lost._id, foundItem: claimedStatusPair.found._id },
    { $set: { status: 'claimed' } }
  );

  const res = await loser.request('/matches/mine');
  assert.equal(res.status, 200);
  const returnedPairKeys = res.data.matches.map((m) => `${m.lostItem._id}:${m.foundItem._id}`);

  assert.ok(returnedPairKeys.includes(`${active.lost._id}:${active.found._id}`));
  assert.equal(returnedPairKeys.includes(`${closedPair.lost._id}:${closedPair.found._id}`), false);
  assert.equal(
    returnedPairKeys.includes(`${claimedStatusPair.lost._id}:${claimedStatusPair.found._id}`),
    false
  );
});

test('notification emails work safely with SMTP off, respect emailNotifications=false, and debounce message emails', async () => {
  const { user: enabledUser } = await registerAndLogin('Email Enabled', 'email-on');
  const { user: optedOutUser, email: optedOutEmail } = await registerAndLogin(
    'Email OptOut',
    'email-off'
  );
  await User.updateOne({ _id: optedOutUser._id }, { $set: { emailNotifications: false } });

  // SMTP off: createNotification succeeds and never throws
  const saved = await createNotification({
    user: enabledUser._id,
    kind: 'system',
    text: 'In-app test notification',
    link: '/me',
  });
  assert.ok(saved?._id);

  // Background dispatch error safety & preference/cooldown rules with stubbed sender
  const sent = [];
  clearEmailCooldowns();
  setEmailNotificationSender(async (mail) => {
    sent.push(mail);
  });

  try {
    await dispatchNotificationEmails(
      [
        {
          user: enabledUser._id,
          kind: 'match',
          text: 'Possible match found',
          link: '/items/123',
        },
        {
          user: optedOutUser._id,
          kind: 'claim',
          text: 'Should not email opted-out user',
          link: '/claims/456',
        },
        {
          user: enabledUser._id,
          kind: 'message',
          text: 'First claim message',
          link: '/claims/789',
        },
        {
          user: enabledUser._id,
          kind: 'message',
          text: 'Second message same claim within 15m',
          link: '/claims/789',
        },
      ],
      { smtpConfigured: true }
    );

    assert.equal(sent.length, 2);
    assert.equal(sent[0].subject, 'Possible match for your report');
    assert.ok(sent[0].text.includes('Possible match found'));
    assert.ok(sent[0].text.includes('/items/123'));
    assert.ok(sent[0].text.includes('Settings'));
    assert.equal(sent[1].subject, 'New message on a claim');
    assert.equal(sent.some((m) => m.to === optedOutEmail), false);
  } finally {
    setEmailNotificationSender(null);
    clearEmailCooldowns();
  }
});

test('profile update ignores email/role and change-password keeps current session while revoking old cookies', async () => {
  const { client: sessionA, email, password } = await registerAndLogin('Settings User', 'settings-a');
  const sessionB = createClient(baseUrl);
  const loginB = await sessionB.request('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  assert.equal(loginB.status, 200);

  // PATCH /auth/me updates allowed fields and ignores email/role
  const patchRes = await sessionA.request('/auth/me', {
    method: 'PATCH',
    body: {
      name: 'Updated Name',
      phone: '9876543210',
      usn: '1AT22CS101',
      emailNotifications: false,
      email: 'hacker@evil.edu',
      role: 'admin',
    },
  });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.data.user.name, 'Updated Name');
  assert.equal(patchRes.data.user.phone, '9876543210');
  assert.equal(patchRes.data.user.usn, '1AT22CS101');
  assert.equal(patchRes.data.user.emailNotifications, false);
  assert.equal(patchRes.data.user.email, email);
  assert.equal(patchRes.data.user.role, 'student');

  // Wrong current password returns 400 (not 401) and leaves sessionA valid
  const wrongPwRes = await sessionA.request('/auth/change-password', {
    method: 'POST',
    body: { currentPassword: 'WrongPassword9!', newPassword: 'NewPassword456!' },
  });
  assert.equal(wrongPwRes.status, 400);
  const meAfterWrong = await sessionA.request('/auth/me');
  assert.equal(meAfterWrong.data.user.email, email);

  // Valid change-password keeps sessionA logged in with fresh cookie, rejects sessionB
  const changeOk = await sessionA.request('/auth/change-password', {
    method: 'POST',
    body: { currentPassword: password, newPassword: 'NewPassword456!' },
  });
  assert.equal(changeOk.status, 200);

  const meCurrent = await sessionA.request('/auth/me');
  assert.equal(meCurrent.status, 200);
  assert.equal(meCurrent.data.user.email, email);

  const meOldSession = await sessionB.request('/auth/me');
  assert.equal(meOldSession.status, 200);
  assert.equal(meOldSession.data.user, null);

  // Fixed admin account cannot change password via /auth/change-password
  const { client: admin } = await loginAdmin();
  const adminChange = await admin.request('/auth/change-password', {
    method: 'POST',
    body: { currentPassword: adminPassword, newPassword: 'AnotherPassword123!' },
  });
  assert.equal(adminChange.status, 403);
});

test('handover code completes on match, rejects wrong codes, locks after 5 tries, stays hidden from finder/strangers, and allows legacy claims', async () => {
  const { client: finder } = await registerAndLogin('Code Finder', 'code-finder');
  const { client: claimant, user: claimantUser } = await registerAndLogin(
    'Code Claimant',
    'code-claimant'
  );
  const { client: stranger } = await registerAndLogin('Code Stranger', 'code-stranger');
  const { client: admin } = await loginAdmin();

  const itemA = await createFoundItem(finder, {
    category: 'umbrella',
    title: 'Navy automatic umbrella',
    heldAt: 'with-finder',
  });
  const claimA = await submitClaim(claimant, itemA._id);

  // Pending claim has no handoverCode yet
  const pendingClaimantView = await claimant.request(`/claims/${claimA._id}`);
  assert.equal(pendingClaimantView.data.claim.handoverCode, undefined);

  // Approval generates code internally without exposing it to the finder
  const approveRes = await finder.request(`/claims/${claimA._id}/decision`, {
    method: 'POST',
    body: { decision: 'approve' },
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.data.claim.handoverCode, undefined);

  // Claimant sees 4-digit handoverCode while approved; finder, admin, and stranger do not
  const claimantApprovedView = await claimant.request(`/claims/${claimA._id}`);
  const code = claimantApprovedView.data.claim.handoverCode;
  assert.match(code, /^\d{4}$/);

  const finderApprovedView = await finder.request(`/claims/${claimA._id}`);
  assert.equal(finderApprovedView.data.claim.handoverCode, undefined);
  assert.equal(finderApprovedView.data.claim.handoverRequired, true);

  const adminApprovedView = await admin.request(`/claims/${claimA._id}`);
  assert.equal(adminApprovedView.data.claim.handoverCode, undefined);

  const strangerView = await stranger.request(`/claims/${claimA._id}`);
  assert.equal(strangerView.status, 403);

  // Notification to claimant does NOT contain the code
  const approvalNotif = await Notification.findOne({
    user: claimantUser._id,
    kind: 'decision',
    link: `/claims/${claimA._id}`,
  }).lean();
  assert.equal(approvalNotif.text.includes(code), false);

  // Wrong code is rejected with 400 and counted
  const wrongCode = code === '9999' ? '1111' : '9999';
  const wrongTry1 = await finder.request(`/claims/${claimA._id}/complete`, {
    method: 'POST',
    body: { code: wrongCode },
  });
  assert.equal(wrongTry1.status, 400);
  const afterTry1 = await Claim.findById(claimA._id).lean();
  assert.equal(afterTry1.handoverAttempts, 1);

  // Correct code completes claim and resets attempts
  const goodComplete = await finder.request(`/claims/${claimA._id}/complete`, {
    method: 'POST',
    body: { code },
  });
  assert.equal(goodComplete.status, 200);
  assert.equal(goodComplete.data.claim.status, 'completed');
  assert.equal(goodComplete.data.claim.handoverAttempts, 0);

  // Completed claim no longer returns handoverCode to claimant
  const claimantCompletedView = await claimant.request(`/claims/${claimA._id}`);
  assert.equal(claimantCompletedView.data.claim.handoverCode, undefined);

  // Lockout after 5 wrong attempts
  const itemB = await createFoundItem(finder, {
    category: 'water-bottle',
    title: 'Silver flask',
    heldAt: 'with-finder',
  });
  const claimB = await submitClaim(claimant, itemB._id);
  await finder.request(`/claims/${claimB._id}/decision`, {
    method: 'POST',
    body: { decision: 'approve' },
  });
  const viewB = await claimant.request(`/claims/${claimB._id}`);
  const rightCodeB = viewB.data.claim.handoverCode;
  const badCodeB = rightCodeB === '0000' ? '1234' : '0000';

  for (let i = 0; i < 5; i += 1) {
    const res = await finder.request(`/claims/${claimB._id}/complete`, {
      method: 'POST',
      body: { code: badCodeB },
    });
    assert.equal(res.status, 400);
  }

  // 6th attempt is locked for 15 minutes even with the right code
  const lockedTry = await finder.request(`/claims/${claimB._id}/complete`, {
    method: 'POST',
    body: { code: rightCodeB },
  });
  assert.equal(lockedTry.status, 429);

  // Legacy approved claim without handoverCode still completes without code
  const itemC = await createFoundItem(finder, {
    category: 'books-notes',
    title: 'Physics notebook',
    heldAt: 'with-finder',
  });
  const claimC = await submitClaim(claimant, itemC._id);
  await finder.request(`/claims/${claimC._id}/decision`, {
    method: 'POST',
    body: { decision: 'approve' },
  });
  await Claim.updateOne({ _id: claimC._id }, { $unset: { handoverCode: '' } });

  const finderLegacyView = await finder.request(`/claims/${claimC._id}`);
  assert.equal(finderLegacyView.data.claim.handoverRequired, false);

  const legacyComplete = await finder.request(`/claims/${claimC._id}/complete`, {
    method: 'POST',
  });
  assert.equal(legacyComplete.status, 200);
  assert.equal(legacyComplete.data.claim.status, 'completed');
});
