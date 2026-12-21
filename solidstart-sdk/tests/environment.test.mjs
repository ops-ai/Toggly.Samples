import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once, on } from 'node:events';
import { cp, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { stopOwnedProcess } from './browser-lifecycle.mjs';

// Execute the manifest command directly to own the child, without an npm/shell process tree.
async function render(script, cwd, env, args = []) {
  const [program, ...command] = script.split(' ');
  if (program === 'vite') command.unshift('node_modules/vite/bin/vite.js');
  else assert.equal(program, 'node');
  const child = spawn(process.execPath, [...command, ...args], {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  try {
    let output = '';
    const deadline = AbortSignal.timeout(20_000);
    for await (const [chunk] of on(child.stdout, 'data', { signal: deadline, close: ['end'] })) {
      output += chunk;
      const origin = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (!origin) continue;
      const response = await fetch(origin, { headers: { Accept: 'text/html' }, signal: deadline });
      assert.equal(response.status, 200);
      return await response.text();
    }
    throw new Error('Sample exited before advertising a local address');
  } finally {
    await stopOwnedProcess(child, 'Environment fixture');
  }
}

test('dev and production load local .env for backend gates and public SSR without leaking the backend key', async (t) => {
  // Only copy app sources. Never read a developer's .env or inherit their Toggly credentials.
  const cwd = await mkdtemp(join(tmpdir(), 'solid-start-env-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  for (const name of ['src', 'server.mjs', 'package.json', 'tsconfig.json', 'vite.config.ts']) {
    await cp(name, join(cwd, name), { recursive: true });
  }
  await symlink(join(process.cwd(), 'node_modules'), join(cwd, 'node_modules'), 'junction');
  const requests = [];
  const fixture = createServer((req, res) => {
    requests.push(req.url);
    // Record SDK requests without serving definitions or contacting a live project.
    res.writeHead(404).end();
  });
  fixture.listen(0, '127.0.0.1');
  await once(fixture, 'listening');
  t.after(() => new Promise((resolve) => fixture.close(resolve)));
  const url = 'http://127.0.0.1:' + fixture.address().port;
  const env = { HOST: '127.0.0.1', PORT: '0', NO_COLOR: '1', TOGGLY_ENVIRONMENT: 'Shell' };
  const { scripts } = JSON.parse(await readFile('package.json', 'utf8'));
  const backendKey = 'private-test-only-key';
  await writeFile(
    join(cwd, '.env'),
    [
      'TOGGLY_BACKEND_APP_KEY=' + backendKey,
      'TOGGLY_ENVIRONMENT=File',
      'TOGGLY_BASE_URL=' + url,
      'VITE_TOGGLY_APP_KEY=public-test-only-key',
      'VITE_TOGGLY_ENVIRONMENT=Public',
      'VITE_TOGGLY_BASE_URL=' + url,
    ].join('\n'),
  );
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], {
    cwd,
    env,
    timeout: 30000,
  });
  for (const name of ['dev', 'start']) {
    requests.length = 0;
    const html = await render(
      scripts[name],
      cwd,
      env,
      name === 'dev' ? ['--port', '0', '--strictPort'] : [],
    );
    assert.match(html, /Feature flag workshop/);
    assert.ok(!/Missing (backend|frontend) app key/.test(html), name + ' must load both keys');
    assert.ok(!html.includes(backendKey));
    assert.ok(
      requests.some((path) => path.includes('/' + backendKey + '/Shell')),
      name + ' must honor the shell environment',
    );
    assert.ok(
      requests.some((path) => path.includes('/public-test-only-key/Public')),
      name + ' must fetch frontend definitions during SSR',
    );
  }
  await rm(join(cwd, '.env'));
  const keyless = await render(scripts.dev, cwd, env, ['--port', '0', '--strictPort']);
  assert.match(keyless, /Missing backend app key/);
  assert.match(keyless, /Missing frontend app key/);
  const assets = join(cwd, 'dist/client/assets');
  for (const file of await readdir(assets)) {
    assert.ok(!(await readFile(join(assets, file))).includes(backendKey));
  }
});
