import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { Item } from '../src/models/Item.js';
import { User } from '../src/models/User.js';
import { ensureAdminUser } from '../src/services/adminBootstrap.js';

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
    if (options.body && !headers.has('content-type')) {
      headers.set('content-type', 'application/json');
    }
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body,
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
  assert.ok(env.ADMIN_EMAIL, 'ADMIN_EMAIL must be set in server/.env');
  assert.ok(env.ADMIN_PASSWORD, 'ADMIN_PASSWORD must be set in server/.env');

  await mongoose.connect(env.MONGO_URI);
  await ensureAdminUser();

  const admins = await User.find({ role: 'admin' });
  assert.equal(admins.length, 1, 'Expected exactly one admin user');
  assert.equal(admins[0].email, env.ADMIN_EMAIL);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;
  const stamp = Date.now();
  const studentEmail = `portal-student-${stamp}@campus.edu`;
  const studentPassword = 'StudentVerify123!';
  let studentId = null;
  let deskItemId = null;

  try {
    const adminClient = createClient(baseUrl);
    const studentClient = createClient(baseUrl);
    const anonClient = createClient(baseUrl);

    // 1. Wrong password fails at /auth/admin/login
    const wrongPassRes = await adminClient.request('/auth/admin/login', {
      method: 'POST',
      body: { email: env.ADMIN_EMAIL, password: `${env.ADMIN_PASSWORD}-wrong` },
    });
    assert.equal(wrongPassRes.status, 401, 'Wrong admin password must return 401');
    console.log('1. Wrong admin password rejected with 401');

    // 2. Correct admin credentials succeed at /auth/admin/login
    const okAdminRes = await adminClient.request('/auth/admin/login', {
      method: 'POST',
      body: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD },
    });
    assert.equal(okAdminRes.status, 200, 'Valid admin login must return 200');
    assert.equal(okAdminRes.data.user.role, 'admin');
    console.log('2. Admin login succeeded with role "admin"');

    // 3. Cannot register role "admin" or ADMIN_EMAIL publicly
    const badRegRole = await anonClient.request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Rogue Admin',
        email: `rogue-${stamp}@campus.edu`,
        password: studentPassword,
        role: 'admin',
        acceptTerms: true,
      },
    });
    assert.ok([400, 403].includes(badRegRole.status), 'Public admin registration must be blocked');

    // 4. Register temporary student normally
    const regStudent = await studentClient.request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Portal Test Student',
        email: studentEmail,
        password: studentPassword,
        acceptTerms: true,
      },
    });
    assert.equal(regStudent.status, 201);
    assert.equal(regStudent.data.user.role, 'student');
    studentId = regStudent.data.user._id;
    console.log('3. Public admin registration blocked; student registered cleanly');

    // 5. Student cannot sign in at /auth/admin/login
    const studentAtAdmin = await studentClient.request('/auth/admin/login', {
      method: 'POST',
      body: { email: studentEmail, password: studentPassword },
    });
    assert.equal(studentAtAdmin.status, 403, 'Student at admin login must be rejected with 403');

    // 6. Student cannot access admin APIs
    const fakeId = new mongoose.Types.ObjectId().toString();
    const blockedEndpoints = [
      ['GET', '/admin/overview'],
      ['GET', '/admin/items'],
      ['PATCH', `/admin/items/${fakeId}/status`, { status: 'closed' }],
      ['PATCH', `/admin/items/${fakeId}/hide`, { isHidden: true }],
      ['POST', `/admin/items/${fakeId}/handover`],
      ['GET', '/admin/claims'],
      ['GET', `/admin/claims/${fakeId}`],
      ['GET', '/admin/flags'],
      ['PATCH', `/admin/flags/${fakeId}`, { resolved: true }],
      ['GET', '/admin/users'],
      ['PATCH', `/admin/users/${studentId}`, { isBanned: true }],
    ];
    for (const [method, endpoint, body] of blockedEndpoints) {
      const res = await studentClient.request(endpoint, { method, body });
      assert.equal(res.status, 403, `Expected 403 for student ${method} ${endpoint}, got ${res.status}`);
    }
    console.log(`4. Verified 403 for student across all ${blockedEndpoints.length} admin API endpoints`);

    // 7. Admin cannot modify primary fixed admin account or promote via public register
    const primaryAdmin = admins[0];
    const selfModify = await adminClient.request(`/admin/users/${primaryAdmin._id}`, {
      method: 'PATCH',
      body: { isBanned: true },
    });
    assert.ok([400, 403].includes(selfModify.status), 'Admin self-modification must be rejected');

    // 8. Admin overview metrics & needsAttention oldest-first check
    const overviewRes = await adminClient.request('/admin/overview');
    assert.equal(overviewRes.status, 200);
    for (const key of ['openLostItems', 'openFoundItems', 'pendingClaims', 'deskHeldItems', 'flaggedReports', 'needsAttention']) {
      assert.ok(key in overviewRes.data, `Missing overview field ${key}`);
    }
    const attentionDates = overviewRes.data.needsAttention.map((x) => new Date(x.createdAt).getTime());
    for (let i = 1; i < attentionDates.length; i += 1) {
      assert.ok(attentionDates[i] >= attentionDates[i - 1], 'needsAttention must be sorted oldest first');
    }

    // 9. Admin users list includes reportsCount and allows disable / enable
    const usersRes = await adminClient.request('/admin/users');
    assert.equal(usersRes.status, 200);
    const listedStudent = usersRes.data.users.find((u) => u._id === studentId);
    assert.ok(listedStudent && typeof listedStudent.reportsCount === 'number', 'Users should include reportsCount');

    const disableRes = await adminClient.request(`/admin/users/${studentId}`, {
      method: 'PATCH',
      body: { isBanned: true },
    });
    assert.equal(disableRes.status, 200);
    assert.equal(disableRes.data.user.isBanned, true);

    const bannedLogin = await anonClient.request('/auth/login', {
      method: 'POST',
      body: { email: studentEmail, password: studentPassword },
    });
    assert.equal(bannedLogin.status, 403);

    const enableRes = await adminClient.request(`/admin/users/${studentId}`, {
      method: 'PATCH',
      body: { isBanned: false },
    });
    assert.equal(enableRes.status, 200);
    assert.equal(enableRes.data.user.isBanned, false);
    console.log('5. Verified admin overview, role lock, and user disable/enable flow');

    // 10. Desk handover + hide report check
    const deskItem = await studentClient.request('/items', {
      method: 'POST',
      body: {
        type: 'found',
        title: `Desk Test Card ${stamp}`,
        category: 'id-card',
        description: 'Found near Library desk',
        zone: 'library',
        floor: 'ground',
        hiddenDetail: 'Test desk custody verification',
        date: new Date().toISOString(),
      },
    });
    assert.equal(deskItem.status, 201);
    deskItemId = deskItem.data.item._id;

    const hideRes = await adminClient.request(`/admin/items/${deskItemId}/hide`, {
      method: 'PATCH',
      body: { isHidden: true },
    });
    assert.equal(hideRes.status, 200);
    assert.equal(hideRes.data.item.isHidden, true);

    const publicAfterHide = await anonClient.request(`/items/${deskItemId}`);
    assert.equal(publicAfterHide.status, 404, 'Hidden item must return 404 to public viewer');

    const handoverRes = await adminClient.request(`/admin/items/${deskItemId}/handover`, {
      method: 'POST',
      body: { collectorUsn: '1AT23CS099', idVerified: true },
    });
    assert.equal(handoverRes.status, 200);
    assert.equal(handoverRes.data.item.status, 'returned');
    console.log('6. Verified report hide/public-404 and Security desk handover');

    // 11. Admin login rate limit (max 5 per 15 min)
    // Prior attempts against this server instance: 3 (wrong pass + ok admin + student@admin)
    await anonClient.request('/auth/admin/login', {
      method: 'POST',
      body: { email: env.ADMIN_EMAIL, password: 'bad-password-4' },
    });
    await anonClient.request('/auth/admin/login', {
      method: 'POST',
      body: { email: env.ADMIN_EMAIL, password: 'bad-password-5' },
    });
    const rateLimited = await anonClient.request('/auth/admin/login', {
      method: 'POST',
      body: { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD },
    });
    assert.equal(rateLimited.status, 429, `Expected 429 on 6th admin login attempt, got ${rateLimited.status}`);
    console.log('7. Verified admin login rate limit (429 after 5 attempts)');

    console.log('\nALL PORTAL VERIFICATION CHECKS PASSED');
  } finally {
    if (deskItemId) await Item.deleteOne({ _id: deskItemId }).catch(() => {});
    if (studentId) await User.deleteOne({ _id: studentId }).catch(() => {});
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('Portal verification failed:', err);
  process.exit(1);
});
