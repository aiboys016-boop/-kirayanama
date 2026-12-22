import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';

let mem, token, roomA, roomB, resident;
const auth = () => ({ Authorization: `Bearer ${token}` });
const req = (method, url, body) => request(app)[method]('/api'+url).set(auth()).send(body);
beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri('full_site_regressions'));
  const r=await request(app).post('/api/auth/register').send({hostelName:'Synthetic Regression PG',name:'QA owner',email:'fullqa@qa.test',phone:'9801111111',password:'Synthetic@123'});
  expect(r.status).toBe(201);token=r.body.data.accessToken;
  roomA=(await req('post','/rooms',{roomNumber:'A',floor:1,roomType:'triple',capacity:3,rentAmount:4000})).body.data.room;
  roomB=(await req('post','/rooms',{roomNumber:'B',floor:1,roomType:'single',capacity:1,rentAmount:7000})).body.data.room;
  const t=await req('post','/tenants',{name:'QA resident',email:'resident@qa.test',phone:'9801111112',password:'Synthetic@123',tenantProfile:{roomId:roomA._id,rentAmount:4000,joiningDate:'2028-02-28',notice:{reason:'Preserve profile data'}}});
  expect(t.status).toBe(201);resident=t.body.data.tenant;
},60000);
afterAll(async()=>{await mongoose.connection.dropDatabase();await mongoose.disconnect();await mem?.stop();});

describe('tenant editor room transfer',()=>{
 it('updates both room occupancy lists when the tenant editor changes a room',async()=>{
  expect((await req('put','/tenants/'+resident._id,{tenantProfile:{roomId:roomB._id}})).status).toBe(200);
  const a=(await req('get','/rooms/'+roomA._id)).body.data.room;
  const b=(await req('get','/rooms/'+roomB._id)).body.data.room;
  expect(a.currentOccupancy).toBe(0);expect(b.currentOccupancy).toBe(1);
  expect(b.assignedTenants.map(x=>String(x._id||x))).toContain(resident._id);
 });
 it('preserves the tenant rent override and existing profile fields',async()=>{
  const t=(await req('get','/tenants/'+resident._id)).body.data.tenant;
  expect(t.tenantProfile.rentAmount).toBe(4000);expect(t.tenantProfile.notice.reason).toBe('Preserve profile data');
 });
 it('rejects negative profile rent instead of saving invalid money',async()=>{
  expect((await req('put','/tenants/'+resident._id,{tenantProfile:{rentAmount:-1}})).status).toBe(422);
  const t=(await req('get','/tenants/'+resident._id)).body.data.tenant;expect(t.tenantProfile.rentAmount).toBe(4000);
 });
 it('rejects a full destination before changing the tenant profile',async()=>{
  const t=await req('post','/tenants',{name:'QA second',email:'second@qa.test',phone:'9801111113',password:'Synthetic@123',tenantProfile:{roomId:roomA._id,rentAmount:6000,joiningDate:'2028-01-01'}});
  expect(t.status).toBe(201);
  expect((await req('put','/tenants/'+t.body.data.tenant._id,{tenantProfile:{roomId:roomB._id}})).status).toBe(422);
  const saved=(await req('get','/tenants/'+t.body.data.tenant._id)).body.data.tenant;
  expect(String(saved.tenantProfile.roomId._id||saved.tenantProfile.roomId)).toBe(roomA._id);
 });
});

describe('money calculations and retries',()=>{
 let bill;
 it('prorates leap-year February using inclusive joining days',async()=>{
  expect((await req('post','/rents/generate',{month:2,year:2028})).status).toBe(200);
  const rents=(await req('get','/rents?month=2&year=2028')).body.data.rents;
  bill=rents.find(r=>r.tenantId._id===resident._id);
  expect(bill.totalAmount).toBe(Math.round(4000*2/29));expect(bill.note).toContain('2 of 29 days');
 });
 it('does not duplicate a generated bill',async()=>{
  const r=await req('post','/rents/generate',{month:2,year:2028});expect(r.body.data.created).toBe(0);
 });
 it('rejects replaying the same UPI reference on the same partly paid bill',async()=>{
  const first=await req('put',`/rents/${bill._id}/mark-paid`,{method:'upi',amount:100,transactionId:'QA-RETRY-SAME-UTR'});expect(first.status).toBe(200);
  const retry=await req('put',`/rents/${bill._id}/mark-paid`,{method:'upi',amount:100,transactionId:'qa-retry-same-utr'});expect(retry.status).toBe(409);
  const saved=(await req('get','/rents/'+bill._id)).body.data.rent;expect(saved.amountPaid).toBe(100);
 });
 it('rejects an invalid payment method without recording a partial payment',async()=>{
  const r=await req('put',`/rents/${bill._id}/mark-paid`,{method:'imaginary',amount:20});expect(r.status).toBe(422);
  const saved=(await req('get','/rents/'+bill._id)).body.data.rent;expect(saved.amountPaid).toBe(100);
 });
 it('records one payment for simultaneous same-reference taps',async()=>{
  await req('post','/rents/generate',{month:3,year:2028});
  const list=(await req('get','/rents?month=3&year=2028')).body.data.rents;
  const target=list.find(r=>r.tenantId._id===resident._id);
  const body={method:'upi',amount:100,transactionId:'QA-CONCURRENT-UTR'};
  const results=await Promise.all([req('put',`/rents/${target._id}/mark-paid`,body),req('put',`/rents/${target._id}/mark-paid`,body)]);
  expect(results.map(r=>r.status).sort()).toEqual([200,409]);
  const saved=(await req('get','/rents/'+target._id)).body.data.rent;
  expect(saved.amountPaid).toBe(100);expect(saved.payments).toHaveLength(1);
 });
 it('detaches occupancy on move-out after a room transfer',async()=>{
  expect((await req('delete','/tenants/'+resident._id)).status).toBe(200);
  const room=(await req('get','/rooms/'+roomB._id)).body.data.room;expect(room.currentOccupancy).toBe(0);
  const tenant=(await req('get','/tenants/'+resident._id)).body.data.tenant;expect(tenant.tenantProfile.roomId).toBeNull();expect(tenant.tenantProfile.status).toBe('moved_out');
 });
});
