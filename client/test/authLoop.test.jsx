/**
 * Regression test: the silent-login boot effect must run ONCE.
 * It used to depend on a non-memoized `refreshMe`, so every re-render re-ran it
 * → endless /auth/refresh + /auth/me calls while logged in ("Too many requests").
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';

const calls = { refresh: 0, me: 0 };

vi.mock('axios', async (orig) => {
  const real = (await orig()).default;
  const post = vi.fn(async (url) => {
    if (url.includes('/auth/refresh')) {
      calls.refresh += 1;
      if (calls.refresh > 200) throw new Error('runaway loop stopped by test');
      return { data: { data: { user: { _id: 'u1', name: 'Vishal', role: 'admin', orgId: 'o1' }, accessToken: 't' } } };
    }
    return { data: { data: {} } };
  });
  return { default: { ...real, post, create: real.create } };
});

vi.mock('../src/api/client', () => ({
  api: {
    get: vi.fn(async (url) => {
      if (url === '/auth/me') {
        calls.me += 1;
        return { data: { data: { user: { _id: 'u1', name: 'Vishal', role: 'admin', orgId: 'o1' }, managedBusinesses: [{ id: 'o1' }], activeOrgId: 'o1' } } };
      }
      return { data: { data: {} } };
    }),
    post: vi.fn(),
  },
  setAccessToken: vi.fn(),
  setActiveOrgId: vi.fn(),
  setSessionExpiredHandler: vi.fn(),
}));

import { AuthProvider } from '../src/context/AuthContext';

describe('AuthProvider boot', () => {
  beforeEach(() => { calls.refresh = 0; calls.me = 0; });

  it('calls /auth/refresh and /auth/me only once after mount', { timeout: 30000 }, async () => {
    await act(async () => { render(<AuthProvider><div>app</div></AuthProvider>); });
    // give any runaway effect loop plenty of time to show itself
    await act(async () => { await new Promise((r) => setTimeout(r, 1500)); });
    console.log(`refresh=${calls.refresh} me=${calls.me}`);
    expect(calls.refresh).toBe(1);
    expect(calls.me).toBe(1);
  });
});
