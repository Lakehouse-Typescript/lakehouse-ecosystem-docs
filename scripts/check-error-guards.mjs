import assert from 'node:assert/strict';

let checked = 0;
let shared = 0;
const complete = process.argv.includes('--complete');
const paths = process.argv.slice(2).filter(path => path !== '--complete');
const isErrorClass = value => typeof value === 'function' && value.prototype instanceof Error;
for (const path of paths) {
  const main = await import(path.slice(0, -'/errors'.length));
  const catalog = await import(path);
  if (complete) {
    for (const [name, type] of Object.entries(main)) {
      if (isErrorClass(type)) assert.equal(catalog[name], type, path + ' ' + name);
    }
  }
  for (const [key, guard] of Object.entries(catalog)) {
    if (complete && isErrorClass(guard)) {
      assert.equal(typeof catalog['is' + key], 'function', path + ' is' + key);
    }
    if (isErrorClass(guard) && Object.hasOwn(main, key)) {
      assert.equal(main[key], guard, path + ' ' + key);
      shared++;
    }
    if (!key.startsWith('is') || typeof guard !== 'function') continue;
    const name = key.slice(2);
    const type = catalog[name];
    if (!isErrorClass(type)) continue;
    assert.equal(guard(null), false, path + ' ' + key);
    assert.equal(guard(new Error('unrelated')), false, path + ' ' + key);
    if (Object.hasOwn(main, name)) {
      assert.equal(main[key], guard, path + ' ' + key);
    }
    checked++;
  }
}
console.log('PASS', checked, 'public error guards and', shared, 'shared error classes across', paths.length, 'catalogs');
