const test = require('node:test');
const assert = require('node:assert');
const { parseWebConfig } = require('../scripts/generate-firebase-config');

test('llegeix la configuració web en JSON', () => {
  assert.deepStrictEqual(parseWebConfig('{"apiKey":"dummy","projectId":"demo"}'), {
    apiKey: 'dummy',
    projectId: 'demo'
  });
});

test('llegeix l’objecte JavaScript de Firebase', () => {
  const config = parseWebConfig(`{
    apiKey: "dummy",
    projectId: 'demo'
  }`);
  assert.strictEqual(config.apiKey, 'dummy');
  assert.strictEqual(config.projectId, 'demo');
});

test('accepta la declaració const firebaseConfig', () => {
  const config = parseWebConfig('const firebaseConfig = { apiKey: "dummy" };');
  assert.strictEqual(config.apiKey, 'dummy');
});

test('rebutja codi addicional fora de l’objecte', () => {
  assert.throws(() => parseWebConfig('{ apiKey: "dummy" }; throw new Error("bad")'));
});
