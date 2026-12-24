import test from 'node:test'
import assert from 'node:assert/strict'
import { beginBatch, measured, record, summarize } from '../src/metrics.ts'

test('median and range, including even counts and missing metrics', () => {
  assert.equal(summarize([8,3,4]), '4 (3–8)')
  assert.equal(summarize([2,1], 1), '1.5 (1.0–2.0)')
  assert.equal(summarize([]), '—')
})

test('six navigations create three distinct cache namespaces, each used twice', () => {
  const storage = new Map()
  globalThis.sessionStorage = { setItem: (k,v) => storage.set(k,v), getItem: k => storage.get(k) }
  let url
  globalThis.location = { assign: value => { url = value } }
  beginBatch('fixture')
  const paths = []
  for (let i = 0; i < 6; i++) {
    globalThis.location = new URL(url, 'http://127.0.0.1/')
    paths.push(location.pathname)
    assert.equal(record({ visible: true }, 'another'), null)
    const result = record({ visible: true }, 'fixture')
    assert.equal(result.runs.length, i + 1)
    assert.equal(record({ visible: true }, 'fixture'), null)
    url = result.next
  }
  assert.equal(url, undefined)
  assert.equal(new Set(paths).size, 3)
  for (const n of [0,2,4]) assert.equal(paths[n], paths[n + 1])
})

test('operation time cannot precede the first paint and missing paint stays unreported', t => {
  const entries = []
  t.mock.method(performance, 'getEntriesByName', () => entries)
  t.mock.method(performance, 'getEntriesByType', () => [])
  assert.equal(measured(100, 0, true).ready, null)
  entries.push({ startTime: 150 })
  assert.equal(measured(100, 0, true).ready, 150)
  assert.equal(measured(250, 0, true).ready, 250)
})

test('hiding the tab interrupts the batch instead of recording further samples', () => {
  let stored
  globalThis.sessionStorage = { setItem: (_, value) => { stored = value }, getItem: () => stored }
  globalThis.location = { assign: url => { globalThis.location = new URL(url, 'http://127.0.0.1/') } }
  beginBatch('fixture')
  const result = record({ visible: false }, 'fixture')
  assert.equal(result.next, undefined)
  assert.equal(result.runs.length, 1)
})
