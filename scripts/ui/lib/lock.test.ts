import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'browser-slots-'))
process.env.BASE_UI_LOCK_DIR = dir
process.env.BASE_UI_BROWSER_SLOTS = '2'
const lock = await import('./lock')
const LOCK = resolve(import.meta.dirname, 'lock.ts')
type Lease = import('./lock').Lease

/** A process that takes `count` slots, prints `held`, and then does what `then` says. */
function holder(count: number, then: 'wait' | 'exit') {
  const code = `
    const { acquire } = await import(${JSON.stringify(LOCK)})
    await acquire(${count})
    console.log('held')
    ${then === 'exit' ? 'process.exit(0)' : 'setInterval(() => {}, 1000)'}
  `
  const child = spawn('bun', ['-e', code], {
    env: { ...process.env, BASE_UI_LOCK_LENT: '' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const ready = new Promise<void>((done) =>
    child.stdout!.on('data', (d) => String(d).includes('held') && done()),
  )
  const exited = new Promise<number | null>((done) => child.on('exit', (c) => done(c)))
  return { child, ready, exited }
}

// oxlint-disable-next-line unicorn/no-array-sort -- readdirSync returns a new array
const files = () => readdirSync(dir).sort()
let children: ChildProcess[] = []

beforeEach(() => {
  for (const name of readdirSync(dir)) rmSync(join(dir, name), { force: true })
})
afterEach(() => {
  for (const child of children) child.kill('SIGKILL')
  children = []
})

test('a second waiter waits for the holder, names it, and goes once it releases', async () => {
  const first = holder(2, 'wait')
  children.push(first.child)
  await first.ready
  assert.deepEqual(files(), ['slot-0', 'slot-1'])
  assert.equal(lock.tryAcquire(1), undefined)

  const lines: string[] = []
  let got = false
  const waiting = lock.acquire(1, { label: 'second', log: (line) => lines.push(line) })
  waiting.then(() => (got = true))
  await new Promise((r) => setTimeout(r, 600))
  assert.equal(got, false)
  assert.ok(lines.join('\n').includes(`held by pid ${first.child.pid}`))
  assert.equal(
    files().some((name) => name.startsWith('wait-')),
    true,
  )

  first.child.kill('SIGTERM')
  const lease = await waiting
  assert.equal(lease.slots, 1)
  assert.deepEqual(files(), ['slot-0'])
  lease.release()
  assert.deepEqual(files(), [])
})

test('a slot whose holder is dead is taken back', async () => {
  const dead = spawn('true')
  await new Promise((done) => dead.on('exit', done))
  for (const n of [0, 1])
    writeFileSync(
      join(dir, `slot-${n}`),
      JSON.stringify({ pid: dead.pid, command: 'gone', since: '', lease: `${dead.pid}-1` }),
    )
  const lease = lock.tryAcquire(2)
  assert.equal(lease?.slots, 2)
  lease!.release()
})

test('slots are released when the holder exits', async () => {
  const run = holder(2, 'exit')
  children.push(run.child)
  await run.ready
  assert.equal(await run.exited, 0)
  // Listed without the stale-pid cleanup, which would hide a slot left behind.
  assert.deepEqual(files(), [])
})

test('slots are released on SIGINT', async () => {
  const run = holder(2, 'wait')
  children.push(run.child)
  await run.ready
  assert.deepEqual(files(), ['slot-0', 'slot-1'])
  run.child.kill('SIGINT')
  assert.equal(await run.exited, 130)
  assert.deepEqual(files(), [])
})

test('a child borrows the slots its holder lent, and nobody else gets them', async () => {
  const outer = lock.tryAcquire(2)!
  const code = `
    const { tryAcquire } = await import(${JSON.stringify(LOCK)})
    const lease = tryAcquire(2)
    console.log(lease ? 'borrowed ' + lease.slots : 'none')
  `
  const child = spawn('bun', ['-e', code], {
    env: { ...process.env, ...lock.lendEnv(outer) },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  let out = ''
  child.stdout.on('data', (d) => (out += d))
  await new Promise((done) => child.on('exit', done))
  assert.equal(out.trim(), 'borrowed 2')
  const stranger = spawn('bun', ['-e', code.replace('borrowed', 'got')], {
    env: { ...process.env, BASE_UI_LOCK_LENT: '' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  out = ''
  stranger.stdout.on('data', (d) => (out += d))
  await new Promise((done) => stranger.on('exit', done))
  assert.equal(out.trim(), 'none')
  outer.release()
})

/** A process that runs `code` (with `lock` imported) and reports its lines on stdout. */
function script(code: string) {
  const child = spawn(
    'bun',
    ['-e', `const lock = await import(${JSON.stringify(LOCK)})\n${code}`],
    {
      env: { ...process.env, BASE_UI_LOCK_LENT: '' },
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  )
  children.push(child)
  let out = ''
  child.stdout!.on('data', (d) => (out += d))
  const line = (text: string) =>
    new Promise<void>((done) => {
      const check = () => out.includes(text) && done()
      check()
      child.stdout!.on('data', check)
    })
  return { child, line, out: () => out }
}

const tick = (ms: number) => new Promise((r) => setTimeout(r, ms))
const quiet = { log: () => {} }

test('waiters go by priority: a later change waiter goes before an earlier milestone one', async () => {
  const first = holder(2, 'wait')
  children.push(first.child)
  await first.ready
  const order: string[] = []
  const low = lock.acquire(2, { ...quiet, label: 'low', priority: 'milestone' }).then((lease) => {
    order.push('milestone')
    lease.release()
  })
  await tick(300)
  const high = lock.acquire(2, { ...quiet, label: 'high', priority: 'change' }).then((lease) => {
    order.push('change')
    // Holds a while, so the order shows who went first.
    setTimeout(() => lease.release(), 400)
  })
  await tick(300)
  // The ranked tickets sort by priority, also for the old code's plain name sort.
  const tickets = files().filter((name) => name.startsWith('wait-'))
  assert.equal(tickets.length, 2)
  assert.match(tickets[0], /^wait-0-1-/)
  assert.match(tickets[1], /^wait-0-5-/)
  first.child.kill('SIGTERM')
  await Promise.all([low, high])
  assert.deepEqual(order, ['change', 'milestone'])
})

test('waiters of one priority go first come, first served', async () => {
  const first = holder(2, 'wait')
  children.push(first.child)
  await first.ready
  const order: string[] = []
  const take = (name: string) =>
    lock.acquire(2, { ...quiet, label: name, priority: 'lane' }).then((lease) => {
      order.push(name)
      return tick(300).then(() => lease.release())
    })
  const a = take('a')
  await tick(50)
  const b = take('b')
  await tick(50)
  const c = take('c')
  await tick(200)
  first.child.kill('SIGTERM')
  await Promise.all([a, b, c])
  assert.deepEqual(order, ['a', 'b', 'c'])
})

test('a holder yields between units to a higher priority, not to its own', async () => {
  // A standalone holder whose units are 100 ms long.
  const run = script(`
    await lock.acquire(1, { priority: 'standalone' })
    console.log('held')
    for (;;) {
      if (await lock.yieldIfWanted()) console.log('back')
      await new Promise((r) => setTimeout(r, 100))
    }
  `)
  await run.line('held')
  // Its own priority waits: no yield.
  let same: Lease | undefined
  const sameWait = lock.acquire(2, { ...quiet, label: 'same', priority: 'standalone' })
  sameWait.then((lease) => (same = lease))
  await tick(600)
  assert.equal(same, undefined)
  assert.ok(!run.out().includes('back'))
  // A change waiter (2 slots, so it needs the holder's) goes within one unit.
  const t0 = Date.now()
  const change = await lock.acquire(2, { ...quiet, label: 'change', priority: 'change' })
  assert.ok(Date.now() - t0 < 1000, `waited ${Date.now() - t0} ms`)
  assert.equal(change.slots, 2)
  change.release()
  // The holder queued first among the standalone waiters: it has its slot back before 'same'.
  await run.line('back')
  await tick(300)
  assert.equal(same, undefined)
  run.child.kill('SIGTERM')
  ;(await sameWait).release()
})

test('unit() lets running units finish, then gives the slots back once', async () => {
  const lease = await lock.acquire(2, { ...quiet, priority: 'milestone' })
  const events: string[] = []
  let finish!: () => void
  const running = lock.unit(async () => {
    events.push('unit 1 start')
    await new Promise<void>((done) => (finish = done))
    events.push('unit 1 end')
  })
  await tick(10)
  const waiter = lock.acquire(2, { ...quiet, priority: 'push' }).then((other) => {
    events.push('push got slots')
    return new Promise<void>((done) =>
      setTimeout(() => {
        events.push('push released')
        other.release()
        done()
      }, 200),
    )
  })
  await tick(300)
  const next = lock.unit(async () => {
    events.push('unit 2 start')
  })
  await tick(300)
  // The waiter still waits for the running unit, and the next unit waits for the waiter.
  assert.deepEqual(events, ['unit 1 start'])
  finish()
  await Promise.all([running, waiter, next])
  assert.deepEqual(events, [
    'unit 1 start',
    'unit 1 end',
    'push got slots',
    'push released',
    'unit 2 start',
  ])
  assert.equal(lease.slots, 2)
  lease.release()
})

test('an old-format holder ranks lowest, keeps its slots, and is named past the unit limit', async () => {
  // A live process standing in for a holder of a checkout from before BN-365.
  const old = spawn('sleep', ['30'])
  children.push(old)
  const since = new Date(Date.now() - 20 * 60_000).toISOString()
  for (const n of [0, 1])
    writeFileSync(
      join(dir, `slot-${n}`),
      JSON.stringify({ pid: old.pid, command: 'old showcase', since, lease: `${old.pid}-1` }),
    )
  // And its ticket: a ranked waiter queues before it.
  writeFileSync(
    join(dir, `wait-${String(Date.now() - 60_000).padStart(15, '0')}-${old.pid}-2`),
    JSON.stringify({ pid: old.pid, command: 'old waiter', since, lease: '' }),
  )
  const lines: string[] = []
  let got: Lease | undefined
  const waiting = lock.acquire(2, {
    label: 'verify',
    priority: 'milestone',
    log: (l) => lines.push(l),
  })
  waiting.then((lease) => (got = lease))
  await tick(500)
  assert.equal(got, undefined)
  assert.deepEqual(
    files()
      .filter((name) => name.startsWith('wait-'))
      .map((name) => name.slice(0, 7)),
    ['wait-0-', 'wait-00'],
  )
  const text = lines.join('\n')
  assert.ok(text.includes(`pid ${old.pid} (old showcase) [no priority: lowest]`), text)
  assert.ok(text.includes(`pid ${old.pid} (old showcase) has held its slots for 20 min`), text)
  // The old holder ends: its slots are taken back, and the ranked waiter goes before the old one.
  old.kill('SIGKILL')
  const lease = await waiting
  assert.equal(lease.slots, 2)
  lease.release()
})

test('a dead waiter of a higher priority neither blocks the queue nor makes a holder yield', async () => {
  const dead = spawn('true')
  await new Promise((done) => dead.on('exit', done))
  const lease = await lock.acquire(1, { ...quiet, priority: 'milestone' })
  writeFileSync(
    join(dir, `wait-0-1-${String(Date.now()).padStart(15, '0')}-${dead.pid}-1`),
    JSON.stringify({ pid: dead.pid, command: 'gone', since: '', lease: '', priority: 'change' }),
  )
  assert.equal(await lock.yieldIfWanted(), false)
  assert.equal(lease.slots, 1)
  const other = lock.tryAcquire(1)
  assert.equal(other?.slots, 1)
  other!.release()
  lease.release()
})
