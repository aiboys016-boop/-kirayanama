import { describe, it, expect, beforeEach } from 'vitest';
import { api, clearApiCache } from '../src/api/client';

let hits = 0;
// Fake network: count every request that really leaves the app.
api.defaults.adapter = async (config) => {
  hits += 1;
  await new Promise((r) => setTimeout(r, 20));
  return { data: { success: true, data: { url: config.url, n: hits, list: [3, 1, 2] } }, status: 200, statusText: 'OK', headers: {}, config };
};

describe('api GET de-duplication + micro-cache', () => {
  beforeEach(() => { hits = 0; clearApiCache(); });

  it('5 identical GETs at the same time → 1 network call', async () => {
    const res = await Promise.all(Array.from({ length: 5 }, () => api.get('/notifications')));
    expect(hits).toBe(1);
    res.forEach((r) => expect(r.data.success).toBe(true));
  });

  it('repeat within 3 s is served from memory', async () => {
    await api.get('/dashboard/today');
    await api.get('/dashboard/today');
    expect(hits).toBe(1);
  });

  it('each caller gets its own copy (no shared mutation)', async () => {
    const [a, b] = await Promise.all([api.get('/x'), api.get('/x')]);
    a.data.data.list.sort();
    expect(b.data.data.list).toEqual([3, 1, 2]);
  });

  it('a write clears the cache → next GET is fresh', async () => {
    await api.get('/rents');
    await api.post('/rents/1/mark-paid', {});
    await api.get('/rents');
    expect(hits).toBe(3); // get + post + fresh get
  });

  it('different params are different requests', async () => {
    await api.get('/rents', { params: { status: 'paid' } });
    await api.get('/rents', { params: { status: 'pending' } });
    expect(hits).toBe(2);
  });

  it('cache:false and file downloads always hit the network', async () => {
    await api.get('/a', { cache: false });
    await api.get('/a', { cache: false });
    await api.get('/pdf', { responseType: 'blob' });
    await api.get('/pdf', { responseType: 'blob' });
    expect(hits).toBe(4);
  });
});
