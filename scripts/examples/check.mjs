import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: { workspace: { type: 'string', default: '..' }, help: { type: 'boolean', short: 'h' } },
});
if (values.help) {
  console.log('Usage: npm run check:examples -- [--workspace DIR]\nCheck demo scripts, source paths and linked README examples offline.');
  process.exit(0);
}

const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const problems = [];
let demos = 0;
let snippets = 0;

function check(dir, scripts) {
  const report = message => problems.push(`${dir}: ${message}`);
  const file = join(dir, 'README.md');
  const readme = existsSync(file) ? read(file) : '';
  if (!scripts.demo) {
    if (/^[ \t]*(?:\$ )?npm run demo(?:[ \t]|$)/mu.test(readme)) {
      report('Add a demo script or update the README command.');
    }
    return;
  }
  demos++;
  const commands = new Set(['demo']);
  for (const key of commands) {
    const command = scripts[key];
    if (!command) {
      report(`Define the referenced npm script "${key}".`);
      continue;
    }
    for (const [, name] of command.matchAll(/\bnpm run (?:--silent )?([\w:.-]+)/gu)) {
      commands.add(name);
    }
    for (const [path] of command.matchAll(/(?<![.\w])examples\/[\w./-]+/gu)) {
      if (!existsSync(join(dir, path)) && !path.includes('/out/')) {
        report(`Check the example path ${path} in npm run ${key}.`);
      }
    }
  }

  // A local quick start shares its source with the copyable README block.
  const blocks = new Set(Array.from(readme.matchAll(/^```(?:js|ts|mjs|mts)\n([\s\S]*?)^```[ \t]*$/gmu), m => m[1].trim()));
  for (const [, path] of readme.matchAll(/\[local example\]\((examples\/quickstart\.m[jt]s)\)/gu)) {
    const source = join(dir, path);
    if (!existsSync(source) || !blocks.has(read(source).trim())) {
      report(`Keep ${path} and its README code block in sync.`);
    }
    snippets++;
  }
}

for (const entry of readdirSync(values.workspace, { withFileTypes: true })) {
  const dir = join(values.workspace, entry.name);
  const manifest = join(dir, 'package.json');
  if (entry.isDirectory() && !entry.name.startsWith('.') && existsSync(join(dir, '.git')) && existsSync(manifest)) {
    check(dir, JSON.parse(read(manifest)).scripts ?? {});
  }
}
if (!demos) {
  problems.push('Select a workspace containing checkouts with a demo script.');
}
console.log(`Checked ${demos} demos and ${snippets} README examples.`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
