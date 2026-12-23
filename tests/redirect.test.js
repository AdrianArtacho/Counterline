import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../dist/' + path, import.meta.url), 'utf8');
const destination = 'https://muk-labs.github.io/Counterline/';

for (const path of ['', 'app/']) {
  test('Redirect /' + path + ' to the matching MUK-Labs page', () => {
    const html = read(path + 'index.html');
    const script = html.match(/<script>([\s\S]+?)<\/script>/)[1];
    const target = destination + path;
    for (const [search, hash] of [['', ''], ['?code=one%20two&n=2', '#guide'], ['?next=//example.org', '#install']]) {
      const visits = [];
      const location = {search, hash, replace: url => visits.push(url)};
      vm.runInNewContext(script, {location});
      assert.deepEqual(visits, [target + search + hash]);
    }
    assert.ok(html.includes('http-equiv="refresh" content="0; url=' + target + '"'));
    assert.ok(html.includes('<a href="' + target + '">'));
  });
}

test('The original library remains accessible for WAV export', () => {
  const page = read('app/recordings.html');
  assert.doesNotMatch(page, /location\.replace|http-equiv="refresh"/);
  assert.match(page, /id="export"/);
  assert.match(page, /src="app.js"/);
});

test('Old installations use the network online and the original library offline', async () => {
  const handlers = {};
  const root = 'https://adrianartacho.github.io/Counterline/app/';
  const self = { location: new URL(root + 'sw.js'), addEventListener: (type, fn) => { handlers[type] = fn; } };
  const assets = new Set();
  const cache = {
    addAll: paths => paths.forEach(path => {
      assert.ok(existsSync(new URL('../dist/app/' + path, import.meta.url)), path);
      assets.add(path);
    }),
    match: key => {
      const path = typeof key === 'string' ? key : key.url.slice(root.length);
      return assets.has(path) ? path : undefined;
    }
  };
  let online = true;
  const fetch = async request => {
    if (!online) throw new Error('Offline');
    return request.url;
  };
  vm.runInNewContext(read('app/sw.js'), {self, URL, caches: {open: async () => cache}, fetch});
  let ready;
  handlers.install({waitUntil: promise => { ready = promise; }});
  await ready;
  function visit(path) {
    let result;
    handlers.fetch({request: {url: root + path, method: 'GET'}, respondWith: promise => { result = promise; }});
    return result;
  }
  assert.equal(await visit(''), root);
  assert.equal(await visit('recordings.html'), root + 'recordings.html');
  online = false;
  for (const path of ['', '?code=example', 'index.html', 'recordings.html']) {
    assert.equal(await visit(path), 'recordings.html');
  }
  assert.equal(await visit('app.js'), 'app.js');
});
