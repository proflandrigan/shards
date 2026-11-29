// Vitest globalSetup: give the whole test run a private TMPDIR and remove it afterwards.
// Many tests call fs.mkdtempSync(os.tmpdir()) and never clean up, so without this each run
// leaves hundreds of directories in /tmp. Workers inherit process.env, and os.tmpdir() reads
// TMPDIR on each call (POSIX), so everything the tests create lands in the run directory.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ENV_KEYS = ['TMPDIR', 'TMP', 'TEMP'];

module.exports = function setup() {
  const originalEnv = {};
  for (const key of ENV_KEYS) originalEnv[key] = process.env[key];

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shards-vitest-'));
  for (const key of ENV_KEYS) process.env[key] = dir;

  return function teardown() {
    for (const key of ENV_KEYS) {
      if (originalEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnv[key];
    }

    if (process.env.SHARDS_KEEP_TEST_TMP === '1') {
      console.warn(`[shards tests] keeping temp directory: ${dir}`);
      return;
    }

    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch (err) {
      console.warn(`[shards tests] failed to remove temp directory ${dir}: ${err && err.message}`);
    }
  };
};
