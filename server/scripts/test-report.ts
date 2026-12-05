import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Runs the whole test suite once and saves the evidence for docs/TESTING.md:
 *   docs/test-results/vitest-verbose.txt   every test name with its result
 *   docs/test-results/vitest-results.json  the same, machine readable
 * Exits with the test run's own exit code, so a failing suite fails this command too.
 */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, '../docs/test-results');
mkdirSync(outDir, { recursive: true });
const jsonPath = resolve(outDir, 'vitest-results.json');

const run = spawnSync(
  'npx',
  ['vitest', 'run', '--reporter=verbose', '--reporter=json', `--outputFile.json=${jsonPath}`],
  {
    cwd: root,
    shell: true,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
  },
);

const verbose = `${run.stdout ?? ''}${run.stderr ?? ''}`;
writeFileSync(resolve(outDir, 'vitest-verbose.txt'), verbose);
process.stdout.write(verbose);
console.log(`\nSaved: ${resolve(outDir, 'vitest-verbose.txt')}\nSaved: ${jsonPath}`);
process.exit(run.status ?? 1);
