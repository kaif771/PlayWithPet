import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const outDir = path.join(rootDir, '.tmp-test');
const tscBin = path.join(rootDir, 'node_modules', 'typescript', 'bin', 'tsc');

fs.rmSync(outDir, { recursive: true, force: true });

const compile = spawnSync(
  process.execPath,
  [tscBin, '-p', 'tsconfig.test.json'],
  { cwd: rootDir, stdio: 'inherit' }
);

if (compile.status !== 0) {
  fs.rmSync(outDir, { recursive: true, force: true });
  process.exit(compile.status ?? 1);
}

const runTests = spawnSync(
  process.execPath,
  [
    '--test',
    'tests/cloudMigration.test.mjs',
    'tests/localServices.test.mjs',
    'tests/bookingsAndUpdates.test.mjs',
    'tests/community.test.mjs',
    'tests/adoptionLostFound.test.mjs',
    'tests/accountDeletion.test.mjs',
    'tests/reminders.test.mjs',
  ],
  { cwd: rootDir, stdio: 'inherit' }
);

fs.rmSync(outDir, { recursive: true, force: true });
process.exit(runTests.status ?? 1);
