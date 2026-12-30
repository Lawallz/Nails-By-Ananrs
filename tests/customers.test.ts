import assert from 'node:assert/strict';
import test from 'node:test';
import { fetch as data } from '../api/data';
import { listCustomers } from '../backend/customers';
import { loyaltyCard } from '../src/lib/loyalty';
const call = (body: unknown) => data(new Request('https://example.test/api/data', { method: 'POST', headers: { 'cf-connecting-ip': '198.51.100.7' }, body: JSON.stringify(body) }));
test('booking, customer list and history require a signed-in account', async () => {
  const insert = await call({ table: 'bookings', action: 'insert', values: { id: 'x', service_id: 's' } });
  assert.equal(insert.status, 401);
  assert.equal((await call({ action: 'customers' })).status, 403);
  assert.equal((await call({ action: 'my_bookings' })).status, 401);
});
test('a stamp card restarts after ten without hiding the full card', () => {
  assert.deepEqual([0, 1, 9, 10, 11, 20].map(n => { const c = loyaltyCard(n); return [c.current, c.complete, c.fullCards]; }),
    [[0, false, 0], [1, false, 0], [9, false, 0], [10, true, 1], [1, false, 1], [10, true, 2]]);
});
test('panel falls back to bookings only when the account directory is unavailable', async () => {
  let calls = 0;
  const db = (code: string) => ({ query: async () => { if (!calls++) throw Object.assign(new Error(), { code }); return { rows: [] }; } });
  assert.deepEqual(await listCustomers(db('42501')), { customers: [], complete: false });
  calls = 0; await assert.rejects(listCustomers(db('57014')));
});
