import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createGate } from './gate'

const tick = () => new Promise((resolve) => setTimeout(resolve, 5))

test('shared jobs run together and an exclusive one runs apart from them', async () => {
  const gate = createGate()
  const log: string[] = []
  const shared = (name: string) =>
    gate.shared(async () => {
      log.push(`${name} start`)
      await tick()
      log.push(`${name} end`)
    })
  const first = shared('a')
  const second = shared('b')
  await tick()
  const alone = gate.exclusive(async () => {
    log.push('alone start')
    await tick()
    log.push('alone end')
  })
  const late = shared('c')
  await Promise.all([first, second, alone, late])
  assert.deepEqual(log, [
    'a start',
    'b start',
    'a end',
    'b end',
    'alone start',
    'alone end',
    'c start',
    'c end',
  ])
})

test('a failing job gives the gate back', async () => {
  const gate = createGate()
  await assert.rejects(gate.exclusive(async () => Promise.reject(new Error('x'))))
  assert.equal(await gate.shared(async () => 1), 1)
})
