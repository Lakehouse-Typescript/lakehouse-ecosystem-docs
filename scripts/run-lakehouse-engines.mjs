import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repos = fileURLToPath(new URL('../../', import.meta.url));
const cwd = await mkdtemp(join(tmpdir(), 'local-lakehouse-'));
try {
  await mkdir(join(cwd, 'node_modules'));
  for (const directory of [
    'delta typescript', 'iceberg-typescript', 'iceberg-catalog', 'enzyme-typescript',
    'lakepilot-typescript', 'lakebranch-typescript', 'zerobus-typescript',
    'lakeflow-typescript', 'reyden-typescript', 'optima-typescript',
  ]) {
    const { name } = JSON.parse(await readFile(join(repos, directory, 'package.json'), 'utf8'));
    await symlink(join(repos, directory), join(cwd, 'node_modules', name), 'dir');
  }
  const file = 'check-lakehouse-engines.mts';
  await copyFile(new URL(file, import.meta.url), join(cwd, file));
  execFileSync(process.execPath, ['--experimental-strip-types', file], { cwd, stdio: 'inherit' });
} finally {
  await rm(cwd, { recursive: true, force: true });
}
