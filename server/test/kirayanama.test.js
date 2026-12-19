// Kirayanama additions: Aaj screen, private pay link + UTR claim, demo login.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { runSeed } from '../src/seed/seed.js';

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
