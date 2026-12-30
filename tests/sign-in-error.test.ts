import assert from 'node:assert/strict';
import test from 'node:test';
import { signInErrorMessage } from '../src/lib/signInError';
test('each sign-in failure explains the way out', () => {
  assert.equal(signInErrorMessage('access_denied'), '');
  assert.match(signInErrorMessage('account_not_linked'), /conta com senha/);
  assert.match(signInErrorMessage('state_mismatch'), /interrompido/);
  assert.match(signInErrorMessage('INVALID_TOKEN'), /link expirou/);
  assert.match(signInErrorMessage('invalid_code'), /código: invalid_code/);
  assert.ok(!signInErrorMessage('<b>x</b>').includes('<'));
});
