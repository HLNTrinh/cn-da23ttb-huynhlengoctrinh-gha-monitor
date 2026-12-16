import assert from 'node:assert/strict';
import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';
import { test } from 'node:test';
import { hashAdminPassword, verifyAdminPassword } from '../src/services/adminAuthService.js';

const scrypt = promisify(scryptCallback);

test('new admin passwords are stored as bcrypt hashes', async () => {
  const password = 'SecureAdminPassword42';
  const hash = await hashAdminPassword(password);

  assert.match(hash, /^\$2[aby]\$/);
  assert.equal(await verifyAdminPassword(password, hash), true);
  assert.equal(await verifyAdminPassword('different-password', hash), false);
});

test('existing scrypt admin password hashes remain verifiable', async () => {
  const password = 'LegacyAdminPassword42';
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  const hash = `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`;

  assert.equal(await verifyAdminPassword(password, hash), true);
  assert.equal(await verifyAdminPassword('different-password', hash), false);
});
