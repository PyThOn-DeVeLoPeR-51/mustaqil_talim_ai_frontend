/* eslint-disable @typescript-eslint/no-require-imports -- Standalone Node.js smoke test. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

// Minimal hook adapter for the generation guard only, not a React DOM test.
// Replaying effect setup/cleanup simulates the lifecycle of one mounted instance.
let setup;
const react = {
  useRef: (value) => ({ current: value }),
  useCallback: (callback) => callback,
  useEffect: (effect) => { setup = effect; },
};
const file = path.join(__dirname, '..', 'src', 'lib', 'use-latest-request.ts');
const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const mod = { exports: {} };
vm.runInNewContext(compiled, {
  exports: mod.exports,
  require: (name) => {
    assert.equal(name, 'react');
    return react;
  },
});
const begin = mod.exports.useLatestRequest();
const cleanup = setup();
const first = begin();
assert.equal(first(), true, 'first request is current');
const second = begin();
assert.equal(first(), false, 'old request cannot commit after a new request');
assert.equal(second(), true, 'new request can commit');
cleanup();
assert.equal(second(), false, 'unmount invalidates pending request');
const cleanupAgain = setup();
const third = begin();
assert.equal(third(), true, 'effect setup after cleanup allows new requests');
assert.equal(second(), false, 'old request stays invalid after setup replay');
cleanupAgain();
assert.equal(third(), false, 'repeated cleanup invalidates the latest request');
console.log('request lifecycle: 7 assertions passed (mock hooks; no browser)');
