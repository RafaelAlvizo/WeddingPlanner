import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

test('La función de producción arranca sin require(ESM) y responde JSON a una sesión ausente', () => {
  // Vercel puede impedir que una dependencia CommonJS cargue otra ESM mediante require().
  const script = `
    import handler from './api/planner.ts'
    import { createServer } from 'node:http'
    import { once } from 'node:events'
    import assert from 'node:assert/strict'
    const server = createServer(handler).listen(0, '127.0.0.1')
    await once(server, 'listening')
    try {
      const url = 'http://127.0.0.1:' + server.address().port + '/api/planner'
      const res = await fetch(url, { method: 'POST' })
      assert.equal(res.status, 401)
      assert.equal((await res.json()).error, 'Vuelve a iniciar sesión.')
    } finally {
      server.close()
    }
  `
  const child = spawnSync(
    process.execPath,
    ['--no-experimental-require-module', '--import', 'tsx', '--input-type=module', '--eval', script],
    { encoding: 'utf8', timeout: 60_000 },
  )
  assert.equal(child.status, 0, child.error?.message || child.stderr)
})
