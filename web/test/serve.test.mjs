import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { brotliDecompressSync } from 'node:zlib'
import { createPocServer } from '../tools/serve.mjs'

test('HTML is never cached, scripts use Brotli with an identity fallback, project files stay private', t => {
  const dir = mkdtempSync(join(tmpdir(), 'roomly-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir,'assets'))
  writeFileSync(join(dir,'index.html'), '<p>room</p>')
  writeFileSync(join(dir,'assets/engine.js'), 'fixture')
  writeFileSync(join(dir,'package.json'), '{}')
  const server = createPocServer(dir)
  function request(url, encoding = 'br') {
    const res = { writeHead(status, headers) { Object.assign(this, { status, headers }); return this },
      end(body) { this.body = body } }
    server.emit('request', { method: 'GET', url, headers: { 'accept-encoding': encoding } }, res)
    return res
  }
  const html = request('/sample/abc-123/?n=0')
  assert.equal(html.headers['Cache-Control'], 'no-store')
  assert.equal(brotliDecompressSync(html.body).toString(), '<p>room</p>')
  const engine = request('/sample/abc-123/assets/engine.js?v=1')
  assert.equal(engine.status, 200)
  assert.equal(brotliDecompressSync(engine.body).toString(), 'fixture')
  assert.match(engine.headers['Content-Type'], /javascript/)
  assert.equal(engine.headers['Content-Encoding'], 'br')
  assert.match(engine.headers['Cache-Control'], /immutable/)
  assert.equal(request('/assets/engine.js', 'identity').body.toString(), 'fixture')
  assert.equal(request('/package.json').status, 404)
  assert.equal(request('/../package.json').status, 404)
})
