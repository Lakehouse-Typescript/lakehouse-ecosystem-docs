import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = await mkdtemp(join(tmpdir(), 'shop-models-'))

function run(file, options = []) {
  const script = fileURLToPath(new URL(file, import.meta.url))
  execFileSync(process.execPath, [...options, script, project], {
    stdio: 'inherit',
    env: { ...process.env, DO_NOT_TRACK: '1' },
  })
}

try {
  // Release the query engine before opening PostgreSQL. Only the dbt files cross this boundary.
  run('./report.mjs')
  // Use V8's baseline WebAssembly compiler for this short PGlite session.
  run('./trace.mjs', ['--liftoff-only'])
} finally {
  await rm(project, { recursive: true, force: true })
}
