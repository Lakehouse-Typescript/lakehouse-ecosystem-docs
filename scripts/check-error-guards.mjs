import assert from 'node:assert/strict';

let checked = 0;
let shared = 0;
for (const path of process.argv.slice(2)) {
  const main = await import(path.slice(0, -'/errors'.length));
  const catalog = await import(path);
  for (const [key, guard] of Object.entries(catalog)) {
    if (typeof guard === 'function' && guard.prototype instanceof Error && Object.hasOwn(main, key)) {
      assert.equal(main[key], guard, path + ' ' + key);
      shared++;
    }
    if (!key.startsWith('is') || typeof guard !== 'function') continue;
    const name = key.slice(2);
    const type = catalog[name];
    if (typeof type !== 'function' || !(type.prototype instanceof Error)) continue;
    assert.equal(guard(null), false, path + ' ' + key);
    assert.equal(guard(new Error('unrelated')), false, path + ' ' + key);
    if (Object.hasOwn(main, name)) {
      assert.equal(main[key], guard, path + ' ' + key);
    }
    checked++;
  }
}
console.log('PASS', checked, 'public error guards and', shared, 'shared error classes across', process.argv.length - 2, 'catalogs');
