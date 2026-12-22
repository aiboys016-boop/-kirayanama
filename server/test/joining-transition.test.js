import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { transitionJoiningRent } from '../scripts/lib/joining-transition.mjs';
let mem, db, client;
const id=()=>new mongoose.Types.ObjectId();
const org=id(), otherOrg=id(), resident=id(), otherResident=id(), billId=id(), otherBill=id();
const options=()=>({client,db,orgId:org,rentId:billId,name:'Synthetic Reviewed PG'});
const snapshot=async()=>Object.fromEntries(await Promise.all(['settings','users','rents','payments'].map(async c=>[c,await db.collection(c).find({}).sort({_id:1}).toArray()])));
beforeAll(async()=>{
  mem=await MongoMemoryReplSet.create({replSet:{count:1},instanceOpts:[{args:['--wiredTigerCacheSizeGB','0.25']}]});
  const uri=mem.getUri('reviewed_transition');if(!uri.startsWith('mongodb://127.0.0.1:'))throw Error('Test must use isolated loopback memory DB');
  await mongoose.connect(uri);db=mongoose.connection.db;client=mongoose.connection.getClient();
});
afterAll(async()=>{await mongoose.disconnect();await mem?.stop();});
beforeEach(async()=>{
  await db.dropDatabase();
  await db.collection('settings').insertMany([
    {_id:id(),orgId:org,key:'app',business:{name:'Synthetic Reviewed PG'},rent:{cycleMonths:6,prorateFirstMonth:true,dueDay:5}},
    {_id:id(),orgId:otherOrg,key:'app',business:{name:'Unrelated PG'},rent:{cycleMonths:3,prorateFirstMonth:true,dueDay:7}},
  ]);
  await db.collection('users').insertMany([
    {_id:resident,orgId:org,name:'Synthetic Aarav',role:'tenant',isActive:true,tenantProfile:{joiningDate:new Date('2026-12-22'),rentAmount:4000,cycleMonths:1,status:'active'}},
    {_id:otherResident,orgId:otherOrg,name:'Other Resident',role:'tenant'},
  ]);
  await db.collection('rents').insertMany([
    {_id:billId,orgId:org,tenantId:resident,month:12,year:2026,periodMonths:1,rentAmount:1290,totalAmount:1290,amountPaid:0,status:'pending',payments:[],claim:{status:'none'},dueDate:new Date('2026-12-30'),note:'Joined 22 Dec — 10 of 31 days',payToken:'synthetic-unchanged-link',createdAt:new Date('2026-12-22'),__v:0},
    {_id:otherBill,orgId:otherOrg,tenantId:otherResident,month:12,year:2026,rentAmount:1290,totalAmount:1290,status:'paid',amountPaid:1290,receiptUrl:'/other-existing.pdf',payments:[{amount:1290}]},
  ]);
  await db.collection('payments').insertOne({_id:id(),orgId:otherOrg,rentId:otherBill,amount:1290,status:'success'});
});

describe('approved correction: no deletions and no paid-history edits',()=>{
  it('dry-run writes nothing',async()=>{
    const before=await snapshot();const r=await transitionJoiningRent(options());expect(r.mode).toBe('dry-run');expect(r.currentBill.rentAfter).toBe(4000);expect(await snapshot()).toEqual(before);
  });
  it('atomically changes only target PG rules and its reviewed unpaid invoice',async()=>{
    const before=await snapshot();const r=await transitionJoiningRent({...options(),apply:true});const after=await snapshot();
    expect(r.deletionOperations).toBe(0);expect(r.nextRent.period).toBe('22 Jan 2027 – 22 Feb 2027');
    expect(after.users).toEqual(before.users);expect(after.payments).toEqual(before.payments);
    expect(after.rents).toHaveLength(before.rents.length);expect(after.settings).toHaveLength(before.settings.length);
    expect(after.rents.find(x=>x._id.equals(otherBill))).toEqual(before.rents.find(x=>x._id.equals(otherBill)));
    expect(after.settings.find(x=>x.orgId.equals(otherOrg))).toEqual(before.settings.find(x=>x.orgId.equals(otherOrg)));
    const a=after.rents.find(x=>x._id.equals(billId)),b=before.rents.find(x=>x._id.equals(billId));
    expect(a.rentAmount).toBe(4000);expect(a.totalAmount).toBe(4000);expect(a.payToken).toBe(b.payToken);expect(a.dueDate).toEqual(b.dueDate);expect(a.status).toBe('pending');expect(a.payments).toEqual([]);
    const changed=['billingBasis','periodStart','periodEnd','periodMonths','rentAmount','totalAmount','note','__v'];
    const omit=o=>Object.fromEntries(Object.entries(o).filter(([k])=>!changed.includes(k)));
    expect(omit(a)).toEqual(omit(b));
    expect(a.periodStart.toISOString()).toBe('2026-12-21T18:30:00.000Z');expect(a.periodEnd.toISOString()).toBe('2027-01-21T18:30:00.000Z');
  });
  it.each([
    ['paid',{status:'paid',amountPaid:1290}],
    ['part-paid',{amountPaid:100}],
    ['payment history',{payments:[{amount:100}]}],
    ['receipt',{receiptUrl:'/keep-existing.pdf'}],
    ['claim',{claim:{status:'claimed',amount:1290}}],
    ['changed amount',{rentAmount:2000,totalAmount:2000}],
    ['extra charges',{electricityCharge:200}],
  ])('refuses %s, leaving every record unchanged',async(_name,patch)=>{
    await db.collection('rents').updateOne({_id:billId},{$set:patch});const before=await snapshot();
    await expect(transitionJoiningRent({...options(),apply:true})).rejects.toThrow();expect(await snapshot()).toEqual(before);
  });
  it('refuses a future invoice instead of creating overlap',async()=>{
    await db.collection('rents').insertOne({_id:id(),orgId:org,tenantId:resident,month:1,year:2027});const before=await snapshot();
    await expect(transitionJoiningRent({...options(),apply:true})).rejects.toThrow('future invoice');expect(await snapshot()).toEqual(before);
  });
  it('preserves explicitly reviewed electricity while correcting only the base rent',async()=>{
    await db.collection('rents').updateOne({_id:billId},{$set:{electricityCharge:104,totalAmount:1394}});
    const r=await transitionJoiningRent({...options(),apply:true,expectedExtras:{electricityCharge:104,lateFee:0,discount:0}});
    expect(r.currentBill.totalAfter).toBe(4104);
    const bill=await db.collection('rents').findOne({_id:billId});expect(bill.electricityCharge).toBe(104);expect(bill.totalAmount).toBe(4104);
  });
  it('cannot target another PG invoice',async()=>{
    const before=await snapshot();await expect(transitionJoiningRent({...options(),rentId:otherBill,apply:true})).rejects.toThrow('not found');expect(await snapshot()).toEqual(before);
  });
  it('rolls back the settings change if the invoice write fails',async()=>{
    await db.collection('rents').updateOne({_id:billId},{$set:{__v:'invalid-legacy-version'}});const before=await snapshot();
    await expect(transitionJoiningRent({...options(),apply:true})).rejects.toThrow();expect(await snapshot()).toEqual(before);
  });
});
