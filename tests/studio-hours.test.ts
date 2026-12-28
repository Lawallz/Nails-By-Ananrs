import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingTimes } from '../src/lib/schedule';
import { executeQuery } from '../backend/query';
const free = (date: string, duration: number, bookings: {time:string;duration_minutes:number}[] = []) =>
  bookingTimes(date, duration, bookings, []).filter(s => !s.disabled).map(s => s.time);
test('same hours in December and other months, with lunch free', () => {
  const expected = ['09:00','10:00','11:00','12:00','14:30','15:00','16:00','17:00','18:00','19:00'];
  assert.deepEqual(free('2027-01-05', 60), expected);
  assert.deepEqual(free('2026-12-30', 60), expected);
});
test('Sundays are closed, including December', () => {
  assert.deepEqual(free('2027-01-10', 60), []);
  assert.deepEqual(free('2027-12-05', 60), []);
});
test('30 minutes are kept after and before the next appointment', () => {
  assert.deepEqual(free('2027-01-05', 60, [{time:'16:00',duration_minutes:60}]), ['09:00','10:00','11:00','12:00','14:30','17:30','18:00','19:00']);
});
test('the interval also ends before lunch', () => {
  assert.ok(free('2027-01-05', 120).includes('11:00'));
  assert.ok(!free('2027-01-05', 121).includes('11:00'));
});
test('a visitor cannot choose the account of a booking', async () => {
  const db = { query: async () => { throw new Error('should not run'); } } as any;
  await assert.rejects(executeQuery(db, {table:'bookings',action:'insert',values:{id:'x',user_id:'other'}}, false), {status:403});
});
