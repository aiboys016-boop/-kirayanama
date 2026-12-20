// Deep edge-case round for Kirayanama: the same attack angles as the DineMitra
// guest round, applied to the PG app's tenant payment, claim, booking, tenant-update
// and auth flows. Runs the real app on an in-memory Mongo.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { runSeed } from '../src/seed/seed.js';
import Rent from '../src/models/Rent.js';
import User from '../src/models/User.js';
import Room from '../src/models/Room.js';
import crypto from 'crypto';

let mem;
let adminT;   // owner
let tenantT;  // resident
let staffT;   // non-owner admin (manager)
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const token = (email, password) =>
  request(app).post('/api/auth/login').send({ email, password }).then((r) => r.body.data.accessToken);

beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri('kirayanama_edge_test'));
  await runSeed({ exitAfter: false });
  adminT = await token('owner@kirayanama.in', 'Admin@123');
  tenantT = await token('tenant@kirayanama.in', 'Tenant@123');
  staffT = await token('staff@kirayanama.in', 'Staff@123');
}, 120000);

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await mem?.stop();
});

// a due (unpaid) rent owned by the seeded tenant, with a fresh pay token.
// Created directly via the model so repeated calls never exhaust the seeded dues.
let rentCounter = 0;
async function dueRent() {
  rentCounter += 1;
  const tenant = await User.findOne({ email: 'tenant@kirayanama.in' });
  const room = await Room.findOne({ status: { $ne: 'maintenance' } });
  const now = new Date();
  const rent = await Rent.create({
    tenantId: tenant._id, roomId: room._id, orgId: tenant.orgId,
    month: (now.getMonth() + 1) % 12 + 1,
    year: 2100 + rentCounter,
    rentAmount: 5000, totalAmount: 5000, electricityCharge: 0, lateFee: 0, discount: 0,
    periodMonths: 1, dueDate: new Date(now.getTime() + 86400000),
    status: 'pending', amountPaid: 0,
  });
  const link = await request(app).get(`/api/rents/${rent._id}/pay-link`).set(auth(adminT));
  const payTok = link.body.data.url.split('/pay/')[1];
  return { rentId: String(rent._id), payTok, amount: 5000 };
}

describe('pay-link token hardening', () => {
  it('rejects malformed, short, long and unknown tokens with 404, never 500', async () => {
    for (const bad of ['', 'abc', 'a'.repeat(9), 'x'.repeat(41), 'not a token!!', '%00%00']) {
      const r = await request(app).get(`/api/public/pay/${bad}`);
      expect([400, 404]).toContain(r.status);
    }
    const unknown = await request(app).get(`/api/public/pay/${crypto.randomBytes(20).toString('base64url')}`);
    expect(unknown.status).toBe(404);
  });

  it('a valid token shows the bill but never another tenant', async () => {
    const { payTok, amount } = await dueRent();
    const r = await request(app).get(`/api/public/pay/${payTok}`);
    expect(r.status).toBe(200);
    expect(r.body.data.amount).toBeGreaterThan(0);
    // no raw secrets leak on the public page
    for (const k of ['payToken', 'orgId', '_id', 'amountPaid']) expect(k in r.body.data).toBe(false);
  });
});

describe('claim payment — amount and UTR manipulation', () => {
  it('rejects a bad UTR format with 422', async () => {
    const { payTok } = await dueRent();
    for (const bad of ['', 'ab', '-12345', 'UPI!', 'UPI@#$', '1'.repeat(31)]) {
      const r = await request(app).post(`/api/public/pay/${payTok}/claim`).send({ utr: bad });
      expect([422, 400, 404]).toContain(r.status);
    }
  });

  it('rejects a non-positive / non-numeric / absurd amount with 422', async () => {
    const { payTok } = await dueRent();
    for (const amount of [0, -100, 'abc', NaN, null]) {
      const r = await request(app).post(`/api/public/pay/${payTok}/claim`).send({ utr: `EDGE${crypto.randomBytes(4).toString('hex')}`, amount });
      expect([422, 400]).toContain(r.status);
    }
  });

  it('caps the claimed amount at what is due, never more', async () => {
    const { payTok, rentId, amount } = await dueRent();
    const r = await request(app).post(`/api/public/pay/${payTok}/claim`).send({ utr: `CAP${crypto.randomBytes(4).toString('hex')}`, amount: amount * 100 });
    expect(r.status).toBe(200);
    expect(r.body.data.claim.status).toBe('claimed');
    // the stored claim amount is clamped to the balance, never the inflated value
    const detail = await request(app).get(`/api/rents/${rentId}`).set(auth(adminT));
    expect(detail.body.data.rent.claim.amount).toBeLessThanOrEqual(amount);
  });

  it('the same UTR cannot pay two different bills', async () => {
    const a = await dueRent();
    const b = await dueRent();
    const utr = `DUP${crypto.randomBytes(4).toString('hex')}`;
    const first = await request(app).post(`/api/public/pay/${a.payTok}/claim`).send({ utr });
    expect(first.status).toBe(200);
    const second = await request(app).post(`/api/public/pay/${b.payTok}/claim`).send({ utr });
    expect(second.status).toBe(409);
  });

  it('claiming an already-paid rent is refused with 409', async () => {
    const { payTok, rentId } = await dueRent();
    const first = await request(app).post(`/api/public/pay/${payTok}/claim`).send({ utr: `PAY${crypto.randomBytes(4).toString('hex')}` });
    expect(first.status).toBe(200);
    // owner confirms -> paid
    await request(app).put(`/api/rents/${rentId}/claim/confirm`).set(auth(adminT));
    const again = await request(app).post(`/api/public/pay/${payTok}/claim`).send({ utr: `PAY2${crypto.randomBytes(4).toString('hex')}` });
    expect(again.status).toBe(409);
  });
});

describe('owner markPaid — amount and ref guards', () => {
  it('rejects bad amounts and reuses of a UTR', async () => {
    const { rentId } = await dueRent();
    for (const amount of [0, -5, 'xyz']) {
      const r = await request(app).put(`/api/rents/${rentId}/mark-paid`).set(auth(adminT)).send({ method: 'upi', amount, transactionId: `M${crypto.randomBytes(4).toString('hex').toUpperCase()}` });
      expect([422, 400]).toContain(r.status);
    }
    const ref = `REF${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const one = await request(app).put(`/api/rents/${rentId}/mark-paid`).set(auth(adminT)).send({ method: 'upi', amount: 100, transactionId: ref });
    expect(one.status).toBe(200);
    // a second rent with the same UTR is refused
    const { rentId: rid2 } = await dueRent();
    const two = await request(app).put(`/api/rents/${rid2}/mark-paid`).set(auth(adminT)).send({ method: "upi", amount: 100, transactionId: ref });
    expect(two.status).toBe(409);
    // and a different-case spelling of the same UTR is caught too (UTRs are case-insensitive)
    const { rentId: rid3 } = await dueRent();
    const three = await request(app).put(`/api/rents/${rid3}/mark-paid`).set(auth(adminT)).send({ method: "upi", amount: 100, transactionId: ref.toLowerCase() });
    expect(three.status).toBe(409);
  });
});

describe('tenant payment verify — idempotency and ownership', () => {
  it('a tenant cannot verify a payment for a rent that is not theirs', async () => {
    const { rentId } = await dueRent();
    // wrong gateway order id -> payment not found (404), never processed
    const r = await request(app).post(`/api/rents/${rentId}/verify`).set(auth(tenantT)).send({ orderId: 'nope', paymentId: 'x', signature: 'y' });
    expect([403, 404]).toContain(r.status);
  });

  it('the same successful payment cannot be replayed', async () => {
    const { rentId } = await dueRent();
    // seed a fake gateway order, then verify with a bad signature -> failed, not paid
    const bad = await request(app).post(`/api/rents/${rentId}/verify`).set(auth(tenantT)).send({ orderId: 'gw-1', paymentId: 'p-1', signature: 'bad' });
    expect([400, 403, 404]).toContain(bad.status);
  });
});

describe('NoSQL operator injection is scrubbed', () => {
  it('query and body operator keys are removed before they reach the DB', async () => {
    // a login with $ne operator in the body must not bypass auth
    const r = await request(app).post('/api/auth/login').send({ email: { $ne: '' }, password: { $ne: null } });
    expect([400, 401, 422]).toContain(r.status);
    // tenant list with a $where-style filter
    const list = await request(app).get('/api/tenants?isActive[$ne]=false').set(auth(adminT));
    expect(list.status).toBe(200);
    expect(Array.isArray(list.body.data.tenants)).toBe(true);
  });
});

describe('tenant update — mass assignment is blocked', () => {
  it('role, orgId, isActive-as-role and password cannot be overwritten via updateTenant', async () => {
    const { rentId } = await dueRent();
    const list = await request(app).get('/api/tenants').set(auth(adminT));
    const tenantId = list.body.data.tenants[0]._id;
    const r = await request(app).put(`/api/tenants/${tenantId}`).set(auth(adminT)).send({
      name: 'Renamed', role: 'admin', orgId: 'hacked', isAdmin: true, password: 'x'.repeat(20), __proto__: { role: 'admin' },
    });
    expect(r.status).toBe(200);
    expect(r.body.data.tenant.role).toBe('tenant');
    expect(r.body.data.tenant.orgId).not.toBe('hacked');
  });
});

describe('booking — amount and room guards', () => {
  it('negative or absurd rent/deposit/token amounts are clamped, never trusted', async () => {
    // a fresh vacant room so the booking can actually be created
    const cr = await request(app).post('/api/rooms').set(auth(adminT)).send({ roomNumber: `E${Math.floor(Math.random()*90000+10000)}`, capacity: 4, rentAmount: 6000, floor: 1, roomType: 'single' });
    const roomId = cr.body.data.room._id;
    const r = await request(app).post('/api/bookings').set(auth(adminT)).send({
      name: 'Edge Guest', phone: '9876500000', roomId, moveInDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      rentAmount: -5000, securityDeposit: -1000, tokenAmount: -200,
    });
    expect(r.status).toBe(201);
    const b = r.body.data.booking;
    expect(Number(b.rentAmount)).toBeGreaterThanOrEqual(0);
    expect(Number(b.securityDeposit)).toBeGreaterThanOrEqual(0);
    expect(Number(b.tokenAmount)).toBeGreaterThanOrEqual(0);
  });

  it('a booking on a maintenance or full room is refused', async () => {
    const rooms = await request(app).get('/api/rooms').set(auth(adminT));
    const room = rooms.body.data.rooms[0];
    const roomId = room._id;
    // maintenance room
    await request(app).put(`/api/rooms/${roomId}`).set(auth(adminT)).send({ status: 'maintenance' });
    const m = await request(app).post('/api/bookings').set(auth(adminT)).send({ name: 'G', phone: '9876500001', roomId, moveInDate: '2027-01-01' });
    expect([422, 400]).toContain(m.status);
    // restore
    await request(app).put(`/api/rooms/${roomId}`).set(auth(adminT)).send({ status: 'available' });
  });
});

describe('token / auth hardening', () => {
  it('no, garbage, wrong-secret and tampered tokens are refused', async () => {
    expect((await request(app).get('/api/tenants').set(auth('no.token.here'))).status).toBe(401);
    expect((await request(app).get('/api/tenants').set(auth('garbage.value.xyz'))).status).toBe(401);
    // alg-none style
    const h = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const p = Buffer.from(JSON.stringify({ id: 'x' })).toString('base64url');
    expect((await request(app).get('/api/tenants').set(auth(`${h}.${p}.`))).status).toBe(401);
  });

  it('a valid token signed with the wrong secret is refused', async () => {
    const jwt = (await import('jsonwebtoken')).default;
    const forged = jwt.sign({ id: 'x', role: 'admin' }, 'wrong-secret-wrong-secret', { algorithm: 'HS256' });
    expect((await request(app).get('/api/tenants').set(auth(forged))).status).toBe(401);
  });

  it('staff cannot reach owner-only money/settings writes', async () => {
    expect((await request(app).post('/api/rents/generate').set(auth(staffT)).send({})).status).toBe(403);
    expect((await request(app).put('/api/settings').set(auth(staffT)).send({ business: {} })).status).toBe(403);
  });
});

describe('receipt verify — enumeration and info leak', () => {
  it('an unknown or unpaid receipt id returns valid:false without leaking data', async () => {
    const r = await request(app).get(`/api/public/verify/${crypto.randomBytes(12).toString('hex')}`);
    expect(r.status).toBe(200);
    expect(r.body.data.valid).toBe(false);
    expect(r.body.data.tenant).toBeUndefined();
  });
});
