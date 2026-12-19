// Kirayanama additions: Aaj screen, private pay link + UTR claim, demo login.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { runSeed, resetDemoOrg } from '../src/seed/seed.js';

let mem;
let adminT;
let tenantT;
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const token = async (email, password) => (await request(app).post('/api/auth/login').send({ email, password })).body.data.accessToken;

beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri('kirayanama_test'));
  await runSeed({ exitAfter: false });
  adminT = await token('owner@kirayanama.in', 'Admin@123');
  tenantT = await token('tenant@kirayanama.in', 'Tenant@123');
}, 60000);

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await mem?.stop();
});

describe('Aaj (today) screen', () => {
  it('is owner-only and returns tasks + KPIs', async () => {
    expect((await request(app).get('/api/dashboard/today').set(auth(tenantT))).status).toBe(403);
    const res = await request(app).get('/api/dashboard/today').set(auth(adminT));
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.kpis.totalBeds).toBeGreaterThan(0);
    expect(d.tasks.claims.length).toBe(2); // seeded UTR claims
    expect(d.tasks.dues.length).toBeGreaterThan(0);
    expect(d.tasks.dues.every((r) => !r.utr)).toBe(true); // claimed rents are not double-listed
  });
});

describe('private pay link + UTR claim', () => {
  let rentId;
  let tok;
  beforeAll(async () => {
    const d = (await request(app).get('/api/dashboard/today').set(auth(adminT))).body.data;
    rentId = d.tasks.dues[0].id;
    const link = await request(app).get(`/api/rents/${rentId}/pay-link`).set(auth(adminT));
    expect(link.status).toBe(200);
    expect(link.body.data.text).toContain('/pay/');
    tok = link.body.data.url.split('/pay/')[1];
  });

  it('pay-link is owner-only', async () => {
    expect((await request(app).get(`/api/rents/${rentId}/pay-link`).set(auth(tenantT))).status).toBe(403);
  });

  it('public page shows the bill + UPI intent without login', async () => {
    const res = await request(app).get(`/api/public/pay/${tok}`);
    expect(res.status).toBe(200);
    expect(res.body.data.amount).toBeGreaterThan(0);
    expect(res.body.data.upi.intent).toMatch(/^upi:\/\/pay\?pa=/);
    expect(res.body.data).not.toHaveProperty('phone');
  });

  it('unknown / malformed tokens are 404', async () => {
    expect((await request(app).get('/api/public/pay/nope-nope-nope-1')).status).toBe(404);
    expect((await request(app).get('/api/public/pay/x')).status).toBe(404);
  });

  it('rejects a bad UTR, accepts a good one, owner confirms → paid', async () => {
    expect((await request(app).post(`/api/public/pay/${tok}/claim`).send({ utr: '12' })).status).toBe(422);
    expect((await request(app).post(`/api/public/pay/${tok}/claim`).send({ utr: { $gt: '' } })).status).toBe(422);
    const ok = await request(app).post(`/api/public/pay/${tok}/claim`).send({ utr: '4355 1122 3344' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.claim).toMatchObject({ status: 'claimed', utr: '435511223344' });

    const conf = await request(app).put(`/api/rents/${rentId}/claim/confirm`).set(auth(adminT));
    expect(conf.status).toBe(200);
    expect(conf.body.data.rent.status).toBe('paid');
    expect(conf.body.data.rent.transactionId).toBe('435511223344');

    const after = await request(app).get(`/api/public/pay/${tok}`);
    expect(after.body.data.status).toBe('paid');
    expect((await request(app).post(`/api/public/pay/${tok}/claim`).send({ utr: '999988887777' })).status).toBe(409);
  });

  it('owner can reject a claim; tenant sees it', async () => {
    const d = (await request(app).get('/api/dashboard/today').set(auth(adminT))).body.data;
    const c = d.tasks.claims[0];
    const rej = await request(app).put(`/api/rents/${c.id}/claim/reject`).set(auth(adminT)).send({ note: 'Not in UPI app' });
    expect(rej.status).toBe(200);
    expect(rej.body.data.rent.claim.status).toBe('rejected');
    expect((await request(app).put(`/api/rents/${c.id}/claim/confirm`).set(auth(adminT))).status).toBe(422);
  });
});

describe('demo login', () => {
  it('is disabled unless DEMO_MODE=1', async () => {
    delete process.env.DEMO_MODE;
    expect((await request(app).post('/api/auth/demo').send({ role: 'admin' })).status).toBe(404);
  });
  it('logs in as the seeded owner / tenant in demo mode', async () => {
    process.env.DEMO_MODE = '1';
    const a = await request(app).post('/api/auth/demo').send({ role: 'admin' });
    expect(a.status).toBe(200);
    expect(a.body.data.user.role).toBe('admin');
    const t = await request(app).post('/api/auth/demo').send({ role: 'tenant' });
    expect(t.body.data.user.role).toBe('tenant');
    delete process.env.DEMO_MODE;
  });
});

describe('selling to many PGs', () => {
  let ownerT;
  let orgId;
  beforeAll(async () => {
    const r = await request(app).post('/api/auth/register').send({
      hostelName: 'Naya Boys PG', name: 'Mahesh Joshi', email: 'mahesh.k@example.com', phone: '98765 00011', password: 'Mahesh@1234',
    });
    expect(r.status).toBe(201);
    ownerT = r.body.data.accessToken;
    orgId = r.body.data.organization._id;
  });

  it('a new PG starts empty, with its own name and a setup checklist', async () => {
    const d = (await request(app).get('/api/dashboard/today').set(auth(ownerT))).body.data;
    expect(d.pg.name).toBe('Naya Boys PG');
    expect(d.kpis.totalBeds).toBe(0);
    expect(d.setup).toEqual({ upi: false, rooms: false, tenants: false, rent: false });
    expect(d.tasks.claims).toHaveLength(0);
  });

  it('owner can add a tenant with only name + mobile; tenant logs in with the mobile', async () => {
    await request(app).put('/api/settings').set(auth(ownerT)).send({ payments: { upiVpa: 'mahesh@ybl' } });
    const room = await request(app).post('/api/rooms').set(auth(ownerT))
      .send({ roomNumber: '1', floor: 0, roomType: 'double', capacity: 2, rentAmount: 4000 });
    const t = await request(app).post('/api/tenants').set(auth(ownerT))
      .send({ name: 'Rohit Bisht', phone: '+91 98765-00022', tenantProfile: { roomId: room.body.data.room._id } });
    expect(t.status).toBe(201);
    expect(t.body.data.login.id).toBe('9876500022');
    const pw = t.body.data.login.password;
    expect(pw).toMatch(/^[A-Z][a-z]{3}@\d{4}$/);
    expect(t.body.data.welcome.whatsapp).toContain('wa.me/919876500022');

    const login = await request(app).post('/api/auth/login').send({ email: '98765 00022', password: pw });
    expect(login.status).toBe(200);
    expect(login.body.data.user.role).toBe('tenant');
    expect((await request(app).post('/api/auth/login').send({ email: '9876500022', password: 'Tenant@123' })).status).toBe(401);

    // pay page shows THIS PG's name + UPI, not the demo PG's
    await request(app).post('/api/rents/generate').set(auth(ownerT)).send({ month: 1, year: 2031 });
    const d = (await request(app).get('/api/dashboard/today').set(auth(ownerT))).body.data;
    const link = await request(app).get(`/api/rents/${d.tasks.dues[0].id}/pay-link`).set(auth(ownerT));
    const page = await request(app).get(`/api/public/pay/${link.body.data.url.split('/pay/')[1]}`);
    expect(page.body.data.pg.name).toBe('Naya Boys PG');
    expect(page.body.data.upi.vpa).toBe('mahesh@ybl');
  });

  it("owners never see another PG's data", async () => {
    const r = await request(app).get('/api/tenants?search=priya').set(auth(ownerT));
    expect(r.body.data.tenants).toHaveLength(0);
    const rents = await request(app).get('/api/rents').set(auth(ownerT));
    expect(rents.body.data.rents.every((x) => String(x.orgId || orgId) === String(orgId))).toBe(true);
  });

  it('Join-QR page gets the PG name; enquiries show on Aaj', async () => {
    const info = await request(app).get('/api/public/org/naya-boys-pg');
    expect(info.status).toBe(200);
    expect(info.body.data.name).toBe('Naya Boys PG');
    await request(app).post('/api/leads/public?org=naya-boys-pg').send({ name: 'Ankit', phone: '9876500033' });
    const d = (await request(app).get('/api/dashboard/today').set(auth(ownerT))).body.data;
    expect(d.tasks.enquiries.map((x) => x.name)).toContain('Ankit');
  });

  it('platform console: only listed emails; can activate a plan', async () => {
    expect((await request(app).get('/api/platform/orgs').set(auth(ownerT))).status).toBe(403);
    process.env.PLATFORM_ADMIN_EMAILS = 'owner@kirayanama.in';
    const list = await request(app).get('/api/platform/orgs').set(auth(adminT));
    expect(list.status).toBe(200);
    const row = list.body.data.orgs.find((o) => o.slug === 'naya-boys-pg');
    expect(row).toMatchObject({ state: 'trialing', tenants: 1, beds: 2 });
    expect(row.owner.phone).toContain('98765');
    const act = await request(app).put(`/api/platform/orgs/${orgId}/plan`).set(auth(adminT)).send({ planId: 'starter', months: 3 });
    expect(act.status).toBe(200);
    const b = (await request(app).get('/api/billing').set(auth(ownerT))).body.data;
    expect(b.subscription).toMatchObject({ planId: 'starter', status: 'active' });
    const me = await request(app).get('/api/auth/me').set(auth(adminT));
    expect(me.body.data.platformAdmin).toBe(true);
    delete process.env.PLATFORM_ADMIN_EMAILS;
  });

  it('without Razorpay, a real PG cannot self-activate a plan (manual UPI mode)', async () => {
    const prev = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production-like';
    process.env.PLATFORM_UPI = 'kirayanama@ybl';
    try {
      const c = await request(app).post('/api/billing/checkout').set(auth(ownerT)).send({ planId: 'pro', cycle: 'monthly' });
      expect(c.body.data.mode).toBe('manual');
      expect(c.body.data.upi.intent).toContain('pa=kirayanama%40ybl');
      const a = await request(app).post('/api/billing/activate').set(auth(ownerT)).send({ planId: 'pro', orderId: 'x', paymentId: 'fake', signature: 'x' });
      expect(a.status).toBe(400);
    } finally { process.env.NODE_ENV = prev; delete process.env.PLATFORM_UPI; }
  });

  it('nightly demo reset wipes only the demo PG — real PGs keep their data', async () => {
    await resetDemoOrg();
    const d = (await request(app).get('/api/dashboard/today').set(auth(ownerT))).body.data;
    expect(d.pg.name).toBe('Naya Boys PG');
    expect(d.kpis.tenants).toBe(1);
    const owner = await token('owner@kirayanama.in', 'Admin@123');
    const demo = (await request(app).get('/api/dashboard/today').set(auth(owner))).body.data;
    expect(demo.tasks.claims).toHaveLength(2); // fresh demo data again
  });
});

describe('deep re-test fixes', () => {
  const cookieOf = (res) => (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');

  it('each device keeps its own session (phone login does not log out the laptop)', async () => {
    const laptop = await request(app).post('/api/auth/login').send({ email: 'staff@kirayanama.in', password: 'Staff@123' });
    await new Promise((r) => setTimeout(r, 1100)); // different iat → different token
    const phone = await request(app).post('/api/auth/login').send({ email: 'staff@kirayanama.in', password: 'Staff@123' });
    const lc = cookieOf(laptop);
    const pc = cookieOf(phone);
    expect(lc).not.toBe(pc);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', lc)).status).toBe(200);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', pc)).status).toBe(200);
    // logging out on the phone ends only the phone session
    await new Promise((r) => setTimeout(r, 1100));
    const p2 = await request(app).post('/api/auth/refresh').set('Cookie', pc);
    const pc2 = cookieOf(p2);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', pc)).status).toBe(401); // rotated
    await request(app).post('/api/auth/logout').set('Cookie', pc2);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', pc2)).status).toBe(401);
  }, 20000);

  it('the same mobile cannot be added twice as a tenant (any format)', async () => {
    adminT = await token('owner@kirayanama.in', 'Admin@123'); // demo reset above re-created the owner
    const a = await request(app).post('/api/tenants').set(auth(adminT)).send({ name: 'Dup One', phone: '9876511122' });
    expect([a.status, a.body.message]).toEqual([201, undefined]);
    for (const phone of ['9876511122', '+91 98765 11122', '98765-11122']) {
      const b = await request(app).post('/api/tenants').set(auth(adminT)).send({ name: 'Dup Two', phone });
      expect(b.status).toBe(409);
      expect(b.body.message).toMatch(/already added for Dup One/);
    }
    const c = await request(app).post('/api/tenants').set(auth(adminT)).send({ name: 'Other', phone: '9876511123' });
    expect(c.status).toBe(201);
  });
});
