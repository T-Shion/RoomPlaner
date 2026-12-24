import test from 'node:test'
import assert from 'node:assert/strict'
import { Bridge, connect } from '../src/bridge.ts'
import { RoomModel } from '../src/room/model.ts'

test('ready, GetState, view change, rejection and commit have the expected sequence', async () => {
  const model = new RoomModel()
  const states = []
  const bridge = new Bridge(msg => states.push(msg))
  await assert.rejects(bridge.send('GetState'), /Busy/)
  const post = connect(bridge, model, command => model.setView(command.payload.view))
  assert.equal(states.at(-1).type, 'Ready')
  assert.equal(states.at(-1).payload.count, 30)
  assert.ok(await bridge.send('GetState') >= 0)
  await bridge.send('SetView', { view: 'fps' })
  assert.equal(states.at(-1).payload.view, 'fps')
  await assert.rejects(bridge.send('SetView', { view: 'invalid' }), /InvalidView/)
  assert.equal(states.length, 3)
  assert.equal(model.view, 'fps')
  await bridge.send('SetView', { view: 'overview' })
  model.select(1, model.pieces[0])
  post('SelectionChanged')
  model.move({ x: 5, z: 4 })
  assert.equal(states.at(-1).payload.x, -1.9)
  assert.equal(states.at(-1).stateVersion, 0)
  model.finish(true)
  post('StateChanged')
  assert.equal(states.at(-1).stateVersion, 1)
  assert.equal(states.at(-1).payload.x, 2.925)
  assert.equal(states.at(-1).payload.z, 2.575)
})

test('only one request in flight, wrong ids and stale messages cannot replace current state', async () => {
  const states = []
  const bridge = new Bridge(msg => states.push(msg))
  const ready = { type: 'Ready', ok: true, stateVersion: 0, payload: { count: 30, view: 'overview' } }
  const requests = []
  bridge.dispatch = json => requests.push(JSON.parse(json))
  bridge.receive(JSON.stringify(ready))
  const first = bridge.send('SetView', { view: 'fps' })
  await assert.rejects(bridge.send('GetState'), /Busy/)
  assert.deepEqual(requests, [{ requestId: '1', type: 'SetView', payload: { view: 'fps' } }])
  bridge.receive(JSON.stringify({ ...ready, requestId: '2' }))
  assert.equal(states.length, 1)
  bridge.receive(JSON.stringify({ ...ready, type: 'StateChanged', stateVersion: 1 }))
  bridge.receive(JSON.stringify({ ...ready, requestId: '1' }))
  await assert.rejects(first, /StaleState/)
  bridge.receive(JSON.stringify(ready))
  bridge.receive('{')
  assert.equal(states.length, 2)
  assert.equal(states.at(-1).stateVersion, 1)
})
