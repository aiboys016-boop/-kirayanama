import { beforeAll, afterAll, beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import app from '../src/app.js';
import { signAccessToken } from '../src/utils/jwt.js';
import { runWithTenant } from '../src/lib/tenantContext.js';
import { joiningRentTerms, joiningDay, nextJoiningRent } from '../src/lib/joiningRent.js';
import Rent, { periodLabel } from '../src/models/Rent.js';
import Settings from '../src/models/Settings.js';
import User from '../src/models/User.js';
import Room from '../src/models/Room.js';
import Organization from '../src/models/Organization.js';

const rules = { billingBasis:'joining_date', cycleMonths:1, prorateFirstMonth:false };
const profile = { joiningDate:'2026-12-22T06:15:49Z', rentAmount:4000 };

describe('joining-date arithmetic (India, exclusive renewal end)', () => {
  it('22 Dec to 22 Jan is full monthly rent, not 10/31', () => {
    const r=joiningRentTerms(profile,rules,12,2026);
    expect(r.rentAmount).toBe(4000);
    expect(periodLabel(r)).toBe('22 Dec 2026 – 22 Jan 2027');
    expect(r.periodStart.toISOString()).toBe('2026-12-21T18:30:00.000Z');
    expect(r.dueDate.toISOString()).toBe('2026-12-22T18:29:59.999Z');
  });
  it.each(['2027-01-31', '2028-01-31'])('clamps February without losing original 31st: %s', (joined) => {
    const p={...profile,joiningDate:joined}; const y=Number(joined.slice(0,4));
    const feb=joiningRentTerms(p,rules,2,y), mar=joiningRentTerms(p,rules,3,y);
    expect(joiningDay(feb.periodStart).day).toBe(y===2028?29:28);
    expect(joiningDay(mar.periodStart).day).toBe(31);
    expect(feb.periodEnd).toEqual(mar.periodStart);
  });
  it('leap-day join renews on 28 Feb next year, then returns to 29 in a leap year', () => {
    const p={...profile,joiningDate:'2028-02-29'};
    expect(joiningDay(joiningRentTerms(p,rules,2,2029).periodStart).day).toBe(28);
    expect(joiningDay(joiningRentTerms(p,rules,2,2032).periodStart).day).toBe(29);
  });
  it('uses Indian date around UTC midnight', () => {
    const r=joiningRentTerms({...profile,joiningDate:'2026-12-31T20:00:00Z'},rules,1,2027);
    expect(periodLabel(r)).toBe('1 Jan 2027 – 1 Feb 2027');
  });
  it('does not bill before joining or silently accept missing joining dates',()=>{
    expect(joiningRentTerms(profile,rules,11,2026)).toBeNull();
    expect(()=>joiningRentTerms({},rules,1,2027)).toThrow('joining date');
  });
  it('respects a 3-month override with the original anniversary anchor',()=>{
    const r=joiningRentTerms({...profile,cycleMonths:3},rules,2,2027);
    expect(periodLabel(r)).toBe('22 Dec 2026 – 22 Mar 2027');expect(r.rentAmount).toBe(12000);
  });
  it('preserves calendar labels and forecasts from a settled legacy invoice',()=>{
    const old={month:12,year:2026,periodMonths:1,status:'paid',totalAmount:1290};
    expect(periodLabel(old)).toBe('December 2026');
    const next=nextJoiningRent(profile,rules,old);
    expect(next.period).toBe('22 Jan 2027 – 22 Feb 2027');expect(next.amount).toBe(4000);
    expect(nextJoiningRent(profile,{billingBasis:'calendar'},old)).toBeNull();
    expect(nextJoiningRent({...profile,status:'moved_out'},rules,old)).toBeNull();
  });
});

let mem, org, otherOrg, owner, resident, room, otherOwner, otherResident;
const scoped=(fn)=>runWithTenant(org._id,async()=>await fn());
const api=(method,url,body,user=owner)=>request(app)[method]('/api'+url).set('Authorization','Bearer '+signAccessToken(user)).send(body);
const at=(date)=>vi.setSystemTime(new Date(date));

beforeAll(async()=>{
  mem=await MongoMemoryServer.create();await mongoose.connect(mem.getUri('joining_date_isolated'));
  await Rent.init();
  org=await Organization.create({name:'Synthetic Joining PG',slug:'joining-test',subscription:{status:'active',currentPeriodEnd:'2099-01-01'}});
  otherOrg=await Organization.create({name:'Calendar PG',slug:'calendar-test',subscription:{status:'active',currentPeriodEnd:'2099-01-01'}});
  await scoped(async()=>{
    owner=await User.create({name:'Joining Owner',email:'joining-owner@qa.test',password:'Synthetic@123',role:'admin'});
    room=await Room.create({roomNumber:'J1',floor:1,roomType:'triple',capacity:3,rentAmount:4000});
    resident=await User.create({name:'Joining Resident',email:'joining-resident@qa.test',password:'Synthetic@123',role:'tenant',tenantProfile:{...profile,roomId:room._id,status:'active'}});
    await Settings.create({rent:rules});
  });
  await runWithTenant(otherOrg._id,async()=>{
    otherOwner=await User.create({name:'Calendar Owner',email:'calendar-owner@qa.test',password:'Synthetic@123',role:'admin'});
    otherResident=await User.create({name:'Calendar Resident',email:'calendar-resident@qa.test',password:'Synthetic@123',role:'tenant',tenantProfile:{...profile,roomId:room._id,status:'active'}});
    await Settings.create({});
  });
});
afterAll(async()=>{await mongoose.connection.dropDatabase();await mongoose.disconnect();await mem?.stop();});
beforeEach(async()=>{
  vi.useFakeTimers({toFake:['Date']});at('2027-01-21T10:00:00Z');
  await scoped(async()=>{
    await Rent.deleteMany({});
    await Rent.create({tenantId:resident._id,roomId:room._id,month:12,year:2026,periodMonths:1,rentAmount:1290,totalAmount:1290,amountPaid:1290,status:'paid',dueDate:'2026-12-27',receiptUrl:'/old-unchanged.pdf',payments:[{amount:1290,method:'cash',at:'2026-12-26'}]});
    await User.updateOne({_id:resident._id},{$set:{'tenantProfile.joiningDate':profile.joiningDate,'tenantProfile.cycleMonths':null}});
  });
});
afterEach(()=>vi.useRealTimers());

describe('joining-date API: settled transition, gating and isolation',()=>{
  it('does not generate or prompt for January before 22 Jan; does not back-charge December',async()=>{
    expect((await api('post','/rents/generate',{month:1,year:2027})).body.data.created).toBe(0);
    expect((await api('post','/rents/generate',{month:12,year:2026})).body.data.created).toBe(0);
    const t=await api('get','/dashboard/today');expect(t.status).toBe(200);expect(t.body.data.tasks.generateRent.count).toBe(0);
    const r=await api('get','/rents',undefined,resident);
    expect(r.body.data.nextRent.period).toBe('22 Jan 2027 – 22 Feb 2027');expect(r.body.data.nextRent.amount).toBe(4000);
    const d=await api('get','/dashboard/tenant',undefined,resident);expect(d.status).toBe(200);expect(d.body.data.nextRent.amount).toBe(4000);
  });
  it('creates full ₹4000 exactly at Indian midnight on 22 Jan; old raw bill unchanged',async()=>{
    const before=await Rent.collection.find({orgId:org._id}).toArray();
    at('2027-01-21T18:29:59.999Z');
    expect((await api('post','/rents/generate',{month:1,year:2027})).body.data.created).toBe(0);
    at('2027-01-21T18:30:00Z');
    expect((await api('get','/dashboard/today')).body.data.tasks.generateRent.count).toBe(1);
    const r=await api('post','/rents/generate',{month:1,year:2027,dueDay:5});expect(r.status).toBe(200);expect(r.body.data.created).toBe(1);
    const jan=await scoped(()=>Rent.findOne({month:1,year:2027}));
    expect(jan.rentAmount).toBe(4000);expect(jan.totalAmount).toBe(4000);expect(jan.note).toBe('');expect(jan.status).toBe('pending');
    expect(periodLabel(jan)).toBe('22 Jan 2027 – 22 Feb 2027');
    expect((await api('get','/dashboard/today')).body.data.tasks.generateRent.count).toBe(0);
    const after=await Rent.collection.findOne({_id:before[0]._id});expect(after).toEqual(before[0]);
    expect((await api('post','/rents/generate',{month:1,year:2027})).body.data.created).toBe(0);
  });
  it('unique index handles simultaneous generate taps without a duplicate or server error',async()=>{
    at('2027-01-22T10:00:00Z');
    const results=await Promise.all([api('post','/rents/generate',{month:1,year:2027}),api('post','/rents/generate',{month:1,year:2027})]);
    expect(results.map(r=>r.status)).toEqual([200,200]);
    expect(await scoped(()=>Rent.countDocuments({month:1,year:2027}))).toBe(1);
  });
  it('electricity cannot create an advance invoice or change the paid legacy invoice',async()=>{
    const before=await Rent.collection.findOne({orgId:org._id,month:12});
    let r=await api('post','/rents/electricity',{roomId:room._id,month:1,year:2027,amount:200});expect(r.status).toBe(200);expect(r.body.data.charged).toBe(0);expect(r.body.data.skippedNotDue).toBe(1);
    r=await api('post','/rents/electricity',{roomId:room._id,month:12,year:2026,amount:200});expect(r.body.data.skippedPaid).toBe(1);
    expect(await Rent.collection.findOne({_id:before._id})).toEqual(before);
  });
  it('electricity-created invoice uses identical full rent and anniversary dates',async()=>{
    at('2027-01-22T10:00:00Z');
    const r=await api('post','/rents/electricity',{roomId:room._id,month:1,year:2027,amount:200});expect(r.status).toBe(200);expect(r.body.data.charged).toBe(1);
    const bill=await scoped(()=>Rent.findOne({month:1,year:2027}));expect(bill.rentAmount).toBe(4000);expect(bill.totalAmount).toBe(4200);expect(periodLabel(bill)).toBe('22 Jan 2027 – 22 Feb 2027');
    expect((await api('post','/rents/generate',{month:1,year:2027})).body.data.created).toBe(0);
  });
  it('due date allows the whole 22nd; overdue starts on the 23rd in India',async()=>{
    at('2027-01-22T10:00:00Z');await api('post','/rents/generate',{month:1,year:2027});
    at('2027-01-22T18:29:59.999Z');let r=await api('get','/rents?month=1&year=2027');expect(r.body.data.rents[0].status).toBe('pending');
    at('2027-01-22T18:30:00Z');r=await api('get','/rents?month=1&year=2027');expect(r.body.data.rents[0].status).toBe('overdue');
  });
  it('rejects invalid input and missing joining dates without partial bills',async()=>{
    at('2027-01-22T10:00:00Z');
    expect((await api('post','/rents/generate',{month:13,year:2027})).status).toBe(422);
    await scoped(()=>User.updateOne({_id:resident._id},{$unset:{'tenantProfile.joiningDate':1}}));
    expect((await api('post','/rents/generate',{month:1,year:2027})).status).toBe(422);
    expect(await scoped(()=>Rent.countDocuments({month:1,year:2027}))).toBe(0);
  });
  it('keeps February and March monthly amounts and boundaries consistent',async()=>{
    at('2027-03-22T10:00:00Z');
    for (const month of [1,2,3]) expect((await api('post','/rents/generate',{month,year:2027})).status).toBe(200);
    const bills=await scoped(()=>Rent.find({year:2027}).sort({month:1}));
    expect(bills.map(r=>r.rentAmount)).toEqual([4000,4000,4000]);
    expect(bills[0].periodEnd).toEqual(bills[1].periodStart);expect(bills[1].periodEnd).toEqual(bills[2].periodStart);
  });
  it('public payment page, payment link, receipt and tenant views keep the same period',async()=>{
    at('2027-01-22T10:00:00Z');await api('post','/rents/generate',{month:1,year:2027});
    let bill=await scoped(()=>Rent.findOne({month:1,year:2027}));
    const label='22 Jan 2027 – 22 Feb 2027';
    const page=await request(app).get('/api/public/pay/'+bill.payToken);expect(page.status).toBe(200);expect(page.body.data.period).toBe(label);expect(page.body.data.amount).toBe(4000);
    expect((await api('get',`/rents/${bill._id}/pay-link`)).body.data.text).toContain(label);
    const paid=await api('put',`/rents/${bill._id}/mark-paid`,{amount:4000,method:'cash'});expect(paid.status).toBe(200);const receipt=await api('get',`/rents/${bill._id}/receipt`);expect(receipt.status).toBe(200);expect(receipt.body.data.receiptUrl).toMatch(/pdf/);
    const verified=await request(app).get('/api/public/verify/'+bill._id);expect(verified.body.data.period).toBe(label);expect(verified.body.data.amount).toBe(4000);
    const tenant=await api('get','/rents',undefined,resident);expect(tenant.body.data.nextRent.period).toBe('22 Feb 2027 – 22 Mar 2027');
    const old=await scoped(()=>Rent.findOne({month:12,year:2026}));expect(old.rentAmount).toBe(1290);expect(old.receiptUrl).toBe('/old-unchanged.pdf');
  });
  it('preserves calendar-month proration and default rules in another PG',async()=>{
    const s=await api('get','/settings',undefined,otherOwner);expect(s.body.data.settings.rent.billingBasis).toBe('calendar');
    const r=await api('post','/rents/generate',{month:12,year:2026},otherOwner);expect(r.status).toBe(200);
    const bill=await Rent.collection.findOne({tenantId:otherResident._id});expect(bill.rentAmount).toBe(1290);expect(bill.periodStart).toBeNull();
    expect(await scoped(()=>Rent.countDocuments({}))).toBe(1);
  });
});
