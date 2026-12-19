// Real-world PG problems: part payments, reused UTRs, mid-month joins,
// 3/6-month fee cycles, notice to leave, police form, Manager / Warden access.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';

let mem;
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let T; // owner token
let roomId;
const now = new Date();
const y = now.getFullYear();
const m = now.getMonth() + 1;
const dim = new Date(y, m, 0).getDate();
const prev = m === 1 ? { m: 12, y: y - 1 } : { m: m - 1, y };
const tenants = {};

async function addTenant(key, name, phone, extra = {}) {
  const res = await request(app).post('/api/tenants').set(auth(T))
    .send({ name, phone, tenantProfile: { roomId, rentAmount: 6000, ...extra } });
  expect(res.status).toBe(201);
  tenants[key] = res.body.data;
}
async function billOf(name) {
  const res = await request(app).get('/api/rents').set(auth(T)).query({ month: m, year: y, limit: 50 });
  const list = Array.isArray(res.body.data) ? res.body.data : res.body.data.rents;
  return list.find((r) => r.tenantId?.name === name);
}

beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri('kirayanama_pgfix_test'));
  const reg = await request(app).post('/api/auth/register').send({
    hostelName: 'Test College Hostel', name: 'Test Owner', email: 'fixowner@gmail.com',
    phone: '9811122233', password: 'Owner@1234', propertyType: 'hostel',
  });
  expect(reg.status).toBe(201);
  expect(reg.body.data.organization.propertyType).toBe('hostel');
  T = reg.body.data.accessToken;
  await request(app).put('/api/settings').set(auth(T)).send({ payments: { upiVpa: 'owner@okaxis', upiPayeeName: 'Owner' } });
  const room = await request(app).post('/api/rooms').set(auth(T))
    .send({ roomNumber: '101', floor: 1, capacity: 3, rentAmount: 6000, roomType: 'triple' });
  roomId = room.body.data.room._id;
  await addTenant('amit', 'Amit Negi', '9700000001', { joiningDate: `${y}-${String(m).padStart(2, '0')}-15`, fatherName: 'Ramesh Negi', college: 'MBPG College' });
  await addTenant('bhuvan', 'Bhuvan Joshi', '9700000002', { joiningDate: `${prev.y}-${String(prev.m).padStart(2, '0')}-01`, cycleMonths: 3 });
  await addTenant('chetan', 'Chetan Rawat', '9700000003', { joiningDate: `${prev.y}-${String(prev.m).padStart(2, '0')}-01` });
  const gen = await request(app).post('/api/rents/generate').set(auth(T)).send({ month: m, year: y });
  expect(gen.body.data.created).toBe(3);
}, 60000);

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await mem?.stop();
});

describe('billing: mid-month join + fee cycles', () => {
  it('prorates the first month for a mid-month joiner', async () => {
    const a = await billOf('Amit Negi');
    expect(a.totalAmount).toBe(Math.round((6000 * (dim - 15 + 1)) / dim));
    expect(a.note).toMatch(/Joined 15/);
  });
  it('bills a 3-month tenant once for 3 months and skips the covered months', async () => {
    const b = await billOf('Bhuvan Joshi');
    expect(b.totalAmount).toBe(18000);
    expect(b.periodMonths).toBe(3);
    expect(b.periodLabel).toContain('–');
    const nm = m === 12 ? 1 : m + 1;
    const ny = m === 12 ? y + 1 : y;
    const next = await request(app).post('/api/rents/generate').set(auth(T)).send({ month: nm, year: ny });
    expect(next.body.data.created).toBe(2); // Bhuvan is already covered
  });
});

describe('part payments + UTR checks', () => {
  it('records a part cash payment and keeps the rest due', async () => {
    const c = await billOf('Chetan Rawat');
    const r1 = await request(app).put(`/api/rents/${c._id}/mark-paid`).set(auth(T)).send({ method: 'cash', amount: 2000 });
    expect(r1.status).toBe(200);
    expect(r1.body.data.balance).toBe(4000);
    expect(r1.body.data.rent.status).not.toBe('paid');
    const today = await request(app).get('/api/dashboard/today').set(auth(T));
    expect(today.body.data.kpis.collected).toBeGreaterThanOrEqual(2000);
    expect(today.body.data.tasks.dues.find((d) => d.name === 'Chetan Rawat').amount).toBe(4000);
    const r2 = await request(app).put(`/api/rents/${c._id}/mark-paid`).set(auth(T)).send({ method: 'cash', amount: 4000 });
    expect(r2.body.data.full).toBe(true);
    expect(r2.body.data.rent.status).toBe('paid');
  });

  it('accepts a part UPI claim and blocks the same UTR on another bill', async () => {
    const a = await billOf('Amit Negi');
    const b = await billOf('Bhuvan Joshi');
    const tokA = (await request(app).get(`/api/rents/${a._id}/pay-link`).set(auth(T))).body.data.url.split('/').pop();
    const tokB = (await request(app).get(`/api/rents/${b._id}/pay-link`).set(auth(T))).body.data.url.split('/').pop();
    const claim = await request(app).post(`/api/public/pay/${tokA}/claim`).send({ utr: '412345678901', amount: 1000 });
    expect(claim.status).toBe(200);
    const dup = await request(app).post(`/api/public/pay/${tokB}/claim`).send({ utr: '412345678901' });
    expect(dup.status).toBe(409);
    expect(dup.body.message).toMatch(/already used/);
    const ok = await request(app).put(`/api/rents/${a._id}/claim/confirm`).set(auth(T));
    expect(ok.body.data.received).toBe(1000);
    expect(ok.body.data.balance).toBe(a.totalAmount - 1000);
    // owner typing the same UTR manually is also caught
    const manual = await request(app).put(`/api/rents/${b._id}/mark-paid`).set(auth(T)).send({ method: 'upi', transactionId: '412345678901' });
    expect(manual.status).toBe(409);
  });
});

describe('notice to leave + police form', () => {
  it('lets a tenant give notice in the app and shows it to the owner', async () => {
    const L = tenants.amit.login;
    const tl = await request(app).post('/api/auth/login').send({ email: L.id, password: L.password });
    const TT = tl.body.data.accessToken;
    const past = await request(app).post('/api/tenants/me/notice').set(auth(TT)).send({ moveOutDate: '2020-01-01' });
    expect(past.status).toBe(422);
    const n = await request(app).post('/api/tenants/me/notice').set(auth(TT)).send({ reason: 'Exams over' });
    expect(n.status).toBe(200);
    expect(n.body.data.noticeDays).toBe(30);
    const today = await request(app).get('/api/dashboard/today').set(auth(T));
    expect(today.body.data.tasks.leaving.some((x) => x.name === 'Amit Negi' && x.noticeBy === 'tenant')).toBe(true);
    const cancel = await request(app).delete(`/api/tenants/${tenants.amit.tenant._id}/notice`).set(auth(T));
    expect(cancel.status).toBe(200);
  });
  it('owner can record a notice for a tenant', async () => {
    const r = await request(app).post(`/api/tenants/${tenants.chetan.tenant._id}/notice`).set(auth(T)).send({ reason: 'Job' });
    expect(r.status).toBe(200);
  });
  it('generates the police verification PDF', async () => {
    const r = await request(app).get(`/api/tenants/${tenants.amit.tenant._id}/police-form`).set(auth(T))
      .buffer(true).parse((res, cb) => { const d = []; res.on('data', (c) => d.push(c)); res.on('end', () => cb(null, Buffer.concat(d))); });
    expect(r.status).toBe(200);
    expect(r.body.slice(0, 4).toString()).toBe('%PDF');
  });
});

describe('Manager / Warden', () => {
  let staffId;
  let MT;
  const mlogin = async () => (await request(app).post('/api/auth/login').send({ email: '9600000009', password: 'Warden@123' })).body.data;

  it('staff can be added with only a mobile number', async () => {
    const r = await request(app).post('/api/staff').set(auth(T))
      .send({ name: 'Gopal Warden', phone: '9600000009', password: 'Warden@123', staffProfile: { staffType: 'security' } });
    expect(r.status).toBe(201);
    expect(r.body.data.login.id).toBe('9600000009');
    staffId = r.body.data.staff._id;
    const dup = await request(app).post('/api/staff').set(auth(T)).send({ name: 'Other', phone: '96000 00009' });
    expect(dup.status).toBe(409);
  });

  it('owner makes the warden a manager without money access', async () => {
    const r = await request(app).put(`/api/staff/${staffId}/manager`).set(auth(T)).send({ manager: true, canSeeMoney: false });
    expect(r.status).toBe(200);
    await sleep(1100);
    const d = await mlogin();
    expect(d.user.role).toBe('admin');
    MT = d.accessToken;
    const today = await request(app).get('/api/dashboard/today').set(auth(MT));
    expect(today.body.data.kpis.collected).toBeNull();
    expect(today.body.data.access).toEqual({ manager: true, canSeeMoney: false });
    expect((await request(app).get('/api/rooms').set(auth(MT))).status).toBe(200);
    expect((await request(app).get('/api/expenses').set(auth(MT))).status).toBe(403);
    expect((await request(app).put('/api/settings').set(auth(MT)).send({ payments: { upiVpa: 'x@ybl' } })).status).toBe(403);
    expect((await request(app).put(`/api/staff/${staffId}/manager`).set(auth(MT)).send({ manager: true, canSeeMoney: true })).status).toBe(403);
    const staffList = (await request(app).get('/api/staff').set(auth(T))).body.data.staff;
    expect(staffList.some((s) => s._id === staffId)).toBe(true);
  });

  it('money switch on → manager sees accounts; removing manager → back to staff', async () => {
    await request(app).put(`/api/staff/${staffId}/manager`).set(auth(T)).send({ manager: true, canSeeMoney: true });
    await sleep(1100);
    MT = (await mlogin()).accessToken;
    expect((await request(app).get('/api/expenses').set(auth(MT))).status).toBe(200);
    await request(app).put(`/api/staff/${staffId}/manager`).set(auth(T)).send({ manager: false });
    await sleep(1100);
    const d = await mlogin();
    expect(d.user.role).toBe('staff');
    expect((await request(app).get('/api/expenses').set(auth(d.accessToken))).status).toBe(403);
    expect((await request(app).get('/api/dashboard/today').set(auth(d.accessToken))).status).toBe(403);
  });
});
