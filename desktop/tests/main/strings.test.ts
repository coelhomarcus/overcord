import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { format } from '../../src/main/strings.js';

describe('strings', () => {
  it('fills variables and leaves unknown ones', () => {
    assert.equal(format('v{{version}} {{other}}', { version: '1.2.0' }), 'v1.2.0 {{other}}');
  });
});
