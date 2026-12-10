/**
 * The browser slots the verification scripts share (BN-340), so runs started by different agents
 * or worktrees wait for each other instead of crowding one machine. Fair since BN-365: waiters go
 * by priority, and a holder gives its slots back between two units of its work.
 *
 * - `SLOTS` slots (`BASE_UI_BROWSER_SLOTS`, default 2): a Chromium Vitest process of
 *   `scripts/ui/test-all.ts` takes 1, a parity run (`scripts/ui/parity/index.ts`, any number of
 *   browsers) takes 2, `scripts/ui/showcase-check.ts` and `scripts/ui/canary.ts` take 1.
 * - A held slot is the file `slot-<n>` holding the holder's pid, command, start time, priority and
 *   the time of its last unit boundary (`unit`). A slot, waiting ticket or mutex whose pid is dead
 *   is taken back by the next process that looks.
 * - Priorities, first served first: `change` (`verify --tier change`), `push`, `lane` (per-edit
 *   browser runs: the canary, `--only`, `--changed` and `--components` runs), `standalone` (parity,
 *   `showcase-check` and `test-all` runs outside `verify`, `lock.ts hold`), `milestone`. Each script
 *   picks its own; `BASE_UI_LOCK_PRIORITY` overrides it. A holder or ticket without a priority
 *   (written by a checkout from before BN-365) ranks below `milestone`.
 * - Waiters queue: a waiter leaves the ticket `wait-0-<rank>-<time>-<pid>-<n>` (rank 1 is
 *   `change`), and the first ticket by name goes first: by priority, then first come. Tickets of
 *   older checkouts (`wait-<time>-...`) sort after every ranked one, in the old code too, so an old
 *   waiter also waits behind them. `tryAcquire` takes slots only while nobody waits.
 * - Units: a holder calls `yieldIfWanted()` between two units of its work (a showcase page, a
 *   parity column run, a canary component, a `verify` step), or wraps each unit in `unit()` when
 *   units run side by side. When a ticket of a higher priority is first in the queue, the holder
 *   gives its slots back and queues again with the time it first queued, so it goes before the
 *   waiters of its own priority that came after it. The check reads the directory's names only.
 *   Each boundary also refreshes the holder's `unit` time (at most every 30 s).
 * - A holder whose current unit is past 15 min (`UNIT_LIMIT_MS`) is named by the waiter, with its
 *   pid, command and minutes. It is not stopped: it may be another session's run.
 * - Slot files change only under a mutex (the file `mutex`, created exclusively, held for a few
 *   file operations).
 * - Slots are released on `release()`, on exit, and on SIGINT, SIGTERM and SIGHUP.
 * - Lending: a holder passes `lendEnv(lease)` to a child process; the child then takes its slots
 *   from the ones the holder lent (`BASE_UI_LOCK_LENT`), not from the free ones, does not queue,
 *   and never yields (its lender does, between its own units).
 *   `bun scripts/ui/lib/lock.ts hold [--slots n] [--priority p] -- <command>` holds slots (all by
 *   default) for the whole command, as one unit: a measurement runs with nothing else in the
 *   browser slots.
 *
 * The directory is `node_modules/.cache/browser-slots/` of the main checkout (git's common
 * directory), so every worktree of one checkout shares it; `BASE_UI_LOCK_DIR` puts it elsewhere.
 *
 *   bun scripts/ui/lib/lock.ts status
 *   bun scripts/ui/lib/lock.ts hold [--slots 2] [--priority standalone] -- bun scripts/ui/test-all.ts
 */
import { spawn, spawnSync } from 'node:child_process'
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  writeSync,
} from 'node:fs'
import { dirname, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../../..')

function lockDir() {
  if (process.env.BASE_UI_LOCK_DIR) return resolve(process.env.BASE_UI_LOCK_DIR)
  const common = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
    cwd: ROOT,
    encoding: 'utf8',
  })
  const main = common.status === 0 ? dirname(common.stdout.trim()) : ROOT
  return resolve(main, 'node_modules/.cache/browser-slots')
}

export const DIR = lockDir()
export const SLOTS = Math.max(1, Number(process.env.BASE_UI_BROWSER_SLOTS) || 2)
const POLL_MS = 200
/** A unit longer than this is named by every waiter. */
export const UNIT_LIMIT_MS = 15 * 60_000
/** How often a holder rewrites its `unit` time at most. */
const BEAT_MS = 30_000

/** First served first. */
export const PRIORITIES = ['change', 'push', 'lane', 'standalone', 'milestone'] as const
export type Priority = (typeof PRIORITIES)[number]
/** The rank in a ticket's name: 1 for `change`; 9 for a holder or ticket without a priority. */
const rankOf = (priority: string | undefined) => PRIORITIES.indexOf(priority as Priority) + 1 || 9
/** A ticket's rank from its name; 9 for an old-format ticket. */
const ticketRank = (name: string) => Number(/^wait-0-(\d)-/.exec(name)?.[1] ?? 9)

/** `fallback`, unless `BASE_UI_LOCK_PRIORITY` names a priority. */
export function priorityOf(fallback: Priority): Priority {
  const env = process.env.BASE_UI_LOCK_PRIORITY as Priority | undefined
  return env && PRIORITIES.includes(env) ? env : fallback
}

export interface Holder {
  pid: number
  command: string
  since: string
  /** The lease the slot belongs to (`<pid>-<n>`). */
  lease: string
  /** The lease of a holder that lent the slot, for a borrowed slot. */
  lentBy?: string
  /** Missing in the files of a checkout from before BN-365: the lowest priority. */
  priority?: Priority
  /** When the holder's current unit started (its last `yieldIfWanted` or `unit`); else `since`. */
  unit?: string
}

export interface Lease {
  id: string
  priority: Priority
  /** The slots this lease holds now (none while it has given them back between two units). */
  readonly slots: number
  /** The files this lease holds now. */
  readonly files: string[]
  release(): void
}

/** What this process knows of one of its leases. */
interface State {
  id: string
  count: number
  priority: Priority
  label: string
  /** When it first queued (or took its slots): its place among the waiters of its priority. */
  queuedAt: number
  files: string[]
  borrowed: boolean
  released: boolean
  /** When its files' `unit` time was last written. */
  beat: number
  log: (line: string) => void
}

const command = () => process.argv.slice(1).join(' ').replace(`${ROOT}/`, '')
let counter = 0
/** The files to remove on exit: slots and tickets. */
const held = new Set<string>()
/** This process's leases, for `yieldIfWanted()` without an argument. */
const owned = new Set<State>()
const states = new WeakMap<Lease, State>()

/** True when `pid` runs (also as another user's process). */
export function alive(pid: number) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM'
  }
}

function read(file: string): Holder | undefined {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return undefined
  }
}

/** Creates `file` only when it does not exist; false when it does. */
function create(file: string, body: object) {
  let fd: number
  try {
    fd = openSync(file, 'wx')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') return false
    throw e
  }
  writeSync(fd, JSON.stringify(body))
  closeSync(fd)
  return true
}

const sleepSync = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
const defaultLog = (line: string) => process.stderr.write(`${line}\n`)

/**
 * Runs `work` under the mutex. A mutex whose holder is dead, or that a file read cut short left
 * without a pid, is taken back.
 */
export function withMutex<T>(work: () => T): T {
  mkdirSync(DIR, { recursive: true })
  const file = resolve(DIR, 'mutex')
  const me = { pid: process.pid, command: command(), since: new Date().toISOString(), lease: '' }
  let unreadable = 0
  while (!create(file, me)) {
    const holder = read(file)
    if (holder ? !alive(holder.pid) : ++unreadable > 25) {
      rmSync(file, { force: true })
      unreadable = 0
      continue
    }
    sleepSync(10)
  }
  try {
    return work()
  } finally {
    rmSync(file, { force: true })
  }
}

/** The files of the directory by kind, with dead holders' files removed. */
function scan() {
  const slots = new Map<number, Holder>()
  const borrowed = new Map<number, Holder>()
  const tickets: { name: string; holder: Holder }[] = []
  for (const name of existsSync(DIR) ? readdirSync(DIR) : []) {
    if (name === 'mutex') continue
    const file = resolve(DIR, name)
    const holder = read(file)
    if (!holder || !alive(holder.pid)) {
      rmSync(file, { force: true })
      continue
    }
    const slot = /^slot-(\d+)$/.exec(name)
    const lent = /^slot-(\d+)\.borrowed$/.exec(name)
    if (slot) slots.set(Number(slot[1]), holder)
    else if (lent) borrowed.set(Number(lent[1]), holder)
    else if (name.startsWith('wait-')) tickets.push({ name, holder })
  }
  // A borrowed slot whose lender let go is free again.
  for (const [n, holder] of borrowed)
    if (slots.get(n)?.lease !== holder.lentBy) {
      rmSync(resolve(DIR, `slot-${n}.borrowed`), { force: true })
      borrowed.delete(n)
    }
  // By name: ranked tickets by rank, then time; old-format tickets after them, by time.
  tickets.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  return { slots, borrowed, tickets }
}

/** The leases this process may borrow from (set by the holder that started it). */
function lenders() {
  return new Set((process.env.BASE_UI_LOCK_LENT ?? '').split(',').filter(Boolean))
}

/** Who holds the slots now, borrowers included. */
export function holders(): Holder[] {
  return withMutex(() => {
    const { slots, borrowed } = scan()
    return [...slots.values(), ...borrowed.values()]
  })
}

/** Who waits, first served first. */
export function waiters(): { name: string; holder: Holder }[] {
  return withMutex(() => scan().tickets)
}

const ticketName = (state: State) =>
  `wait-0-${rankOf(state.priority)}-${String(state.queuedAt).padStart(15, '0')}-${process.pid}-${++counter}`

/**
 * Takes `state.count` slots into `state` if they are free (or lent to this process) and `ticket`
 * may go now. `borrowing`: the slots are lent to this process, so it waits for them without a
 * ticket.
 */
function take(state: State, ticket?: string): { ok: boolean; borrowing: boolean } {
  return withMutex(() => {
    const { slots, borrowed, tickets } = scan()
    const lent = lenders()
    const lendable = [...slots]
      .filter(([n, holder]) => lent.has(holder.lease) && !borrowed.has(n))
      .map(([n]) => n)
    const borrowing = [...slots.values()].some((holder) => lent.has(holder.lease))
    const now = new Date().toISOString()
    const body = (lentBy?: string): Holder => ({
      pid: process.pid,
      command: command(),
      since: now,
      lease: state.id,
      ...(lentBy ? { lentBy } : {}),
      priority: state.priority,
      unit: now,
    })
    let files: string[]
    if (borrowing) {
      // A child of a holder takes from what it was lent and does not queue behind its lender.
      const want = Math.min(
        state.count,
        [...slots.values()].filter((h) => lent.has(h.lease)).length,
      )
      if (lendable.length < want) return { ok: false, borrowing }
      files = lendable.slice(0, want).map((n) => {
        const file = resolve(DIR, `slot-${n}.borrowed`)
        create(file, body(slots.get(n)!.lease))
        return file
      })
    } else {
      const first = tickets[0]?.name
      if (ticket ? first !== ticket : first !== undefined) return { ok: false, borrowing }
      const free = Array.from({ length: SLOTS }, (_, n) => n).filter((n) => !slots.has(n))
      const want = Math.min(state.count, SLOTS)
      if (free.length < want) return { ok: false, borrowing }
      files = free.slice(0, want).map((n) => {
        const file = resolve(DIR, `slot-${n}`)
        create(file, body())
        return file
      })
    }
    if (ticket) {
      rmSync(resolve(DIR, ticket), { force: true })
      held.delete(resolve(DIR, ticket))
    }
    for (const file of files) held.add(file)
    state.files = files
    state.borrowed = borrowing
    state.beat = Date.now()
    return { ok: true, borrowing }
  })
}

/** Removes `state`'s slot files. */
function giveBack(state: State) {
  for (const file of state.files) {
    held.delete(file)
    // Only while it is still this lease's: a file taken back meanwhile may be another's now.
    if (read(file)?.lease === state.id) rmSync(file, { force: true })
  }
  state.files = []
}

function newState(
  count: number,
  options: { label?: string; log?: (line: string) => void; priority?: Priority },
): State {
  return {
    id: `${process.pid}-${++counter}`,
    count,
    priority: options.priority ?? priorityOf('standalone'),
    label: options.label ?? command(),
    queuedAt: Date.now(),
    files: [],
    borrowed: false,
    released: false,
    beat: 0,
    log: options.log ?? defaultLog,
  }
}

function leaseOf(state: State): Lease {
  owned.add(state)
  const lease: Lease = {
    id: state.id,
    priority: state.priority,
    get slots() {
      return state.files.length
    },
    get files() {
      return [...state.files]
    },
    release() {
      if (state.released) return
      state.released = true
      owned.delete(state)
      giveBack(state)
    },
  }
  states.set(lease, state)
  return lease
}

function releaseAll() {
  for (const file of held) rmSync(file, { force: true })
  held.clear()
}

let hooked = false
/** Releases what this process holds on exit and on the signals that end it. */
function hookExit() {
  if (hooked) return
  hooked = true
  process.on('exit', releaseAll)
  for (const [signal, code] of [
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ] as const) {
    process.on(signal, () => {
      releaseAll()
      // Another handler (the canary's restore) ends the process itself; alone, this one does.
      if (process.listenerCount(signal) === 1) process.exit(code)
    })
  }
}

/** `count` slots now, or undefined when they are taken or someone is waiting for slots. */
export function tryAcquire(
  count: number,
  options: { priority?: Priority } = {},
): Lease | undefined {
  hookExit()
  const state = newState(count, options)
  return take(state).ok ? leaseOf(state) : undefined
}

const minutes = (ms: number) => Math.floor(ms / 60_000)
/** How long the holder has been in its current unit. */
const inUnit = (holder: Holder) => Date.now() - Date.parse(holder.unit ?? holder.since)

const describe = (holder: Holder, slots = 1) =>
  `pid ${holder.pid} (${holder.command}) [${holder.priority ?? 'no priority: lowest'}] since ${new Date(holder.since).toLocaleTimeString('en-GB')}${slots > 1 ? `, ${slots} slots` : ''}${holder.lentBy ? `, lent by pid ${holder.lentBy.split('-')[0]}` : ''}, ${minutes(inUnit(holder))} min in its current unit`

/** One entry per lease, with the number of slots it holds. */
function leases(list: Holder[]) {
  const out = new Map<string, { holder: Holder; slots: number }>()
  for (const holder of list) {
    const key = `${holder.lease}|${holder.lentBy ?? ''}`
    const seen = out.get(key)
    if (seen) seen.slots++
    else out.set(key, { holder, slots: 1 })
  }
  return [...out.values()]
}

const describeAll = (list: Holder[]) =>
  leases(list).map(({ holder, slots }) => describe(holder, slots))

/** The lines a waiter prints for the holders past the unit limit. */
function overLimit(list: Holder[], label: string) {
  return leases(list)
    .filter(({ holder }) => !holder.lentBy && inUnit(holder) > UNIT_LIMIT_MS)
    .map(
      ({ holder }) =>
        `lock: ${label}: pid ${holder.pid} (${holder.command}) has held its slots for ${minutes(inUnit(holder))} min in one unit, past the ${UNIT_LIMIT_MS / 60_000} min limit; it is not stopped`,
    )
}

/**
 * Waits until `state` holds its slots, in turn, printing who holds them when it has to wait and
 * again every minute. `ticket`: the ticket it already queued with.
 */
async function wait(state: State, ticket?: string) {
  let first = take(state, ticket)
  if (first.ok) return
  const started = Date.now()
  let told = 0
  if (!ticket && !first.borrowing) {
    ticket = ticketName(state)
    const file = resolve(DIR, ticket)
    withMutex(() =>
      create(file, {
        pid: process.pid,
        command: state.label,
        since: new Date().toISOString(),
        lease: '',
        priority: state.priority,
      }),
    )
    held.add(file)
  }
  try {
    for (;;) {
      if (first.borrowing) {
        // Lent slots: no ticket, no queue; the lender is the one in the queue.
        await new Promise((r) => setTimeout(r, POLL_MS))
        first = take(state)
        if (first.ok) return
        continue
      }
      if (take(state, ticket).ok) {
        if (told)
          state.log(
            `lock: ${state.label}: got ${state.files.length} slots after ${Math.round((Date.now() - started) / 1000)}s`,
          )
        return
      }
      if (Date.now() - told >= 60_000) {
        const list = holders()
        const ahead = waiters().filter((t) => t.name < ticket!)
        state.log(
          `lock: ${state.label} [${state.priority}]: waiting for ${Math.min(state.count, SLOTS)} of ${SLOTS} browser slots; held by ${describeAll(list).join('; ') || 'nobody'}${ahead.length ? `; behind ${ahead.map((t) => `pid ${t.holder.pid} (${t.holder.command}) [${t.holder.priority ?? 'no priority: lowest'}]`).join(', ')}` : ''}`,
        )
        for (const line of overLimit(list, state.label)) state.log(line)
        told = Date.now()
      }
      await new Promise((r) => setTimeout(r, POLL_MS))
    }
  } finally {
    if (ticket) {
      const file = resolve(DIR, ticket)
      held.delete(file)
      rmSync(file, { force: true })
    }
  }
}

/**
 * Waits for `count` slots (at most `SLOTS`) in turn, by `priority` (else `priorityOf('standalone')`)
 * and then first come.
 */
export async function acquire(
  count: number,
  options: { label?: string; log?: (line: string) => void; priority?: Priority } = {},
): Promise<Lease> {
  hookExit()
  mkdirSync(DIR, { recursive: true })
  const state = newState(count, options)
  await wait(state)
  return leaseOf(state)
}

/** Rewrites the `unit` time of `state`'s files, at most every `BEAT_MS`. */
function beat(state: State) {
  if (Date.now() - state.beat < BEAT_MS || !state.files.length) return
  state.beat = Date.now()
  const at = new Date().toISOString()
  withMutex(() => {
    for (const file of state.files) {
      const holder = read(file)
      if (holder?.pid === process.pid) writeFileSync(file, JSON.stringify({ ...holder, unit: at }))
    }
  })
}

/** The leases `yieldIfWanted` and `unit` act on: `lease`, or every one this process holds. */
const targets = (lease?: Lease) =>
  (lease ? [states.get(lease)!] : [...owned]).filter(
    (state) => state && !state.released && state.files.length,
  )

/**
 * True when a ticket of a higher priority than `lease`'s (or any lease of this process) waits.
 * Reads the directory's names only: cheap enough to call before every unit.
 */
export function wanted(lease?: Lease) {
  return outranked(targets(lease))
}

function outranked(list: State[]) {
  const own = list.filter((state) => !state.borrowed)
  if (!own.length) return false
  let names: string[]
  try {
    names = readdirSync(DIR).filter((name) => name.startsWith('wait-0-'))
  } catch {
    return false
  }
  return own.some((state) => names.some((name) => ticketRank(name) < rankOf(state.priority)))
}

/**
 * A unit boundary: when a ticket of a higher priority is first in the queue, gives the slots of
 * `lease` (by default every lease of this process) back, queues again with the time it first
 * queued, and returns once it holds them again. True when it gave its slots back. A borrowed
 * lease never yields.
 */
export async function yieldIfWanted(lease?: Lease): Promise<boolean> {
  let yielded = false
  for (const state of targets(lease)) {
    if (!outranked([state])) {
      beat(state)
      continue
    }
    // Under one mutex: the head is still ahead of it, and its ticket is in the queue before its
    // slots are free, so no waiter of its own priority that came after it passes it.
    const handed = withMutex(() => {
      const head = scan().tickets[0]
      if (!head || ticketRank(head.name) >= rankOf(state.priority)) return undefined
      const ticket = ticketName(state)
      const file = resolve(DIR, ticket)
      create(file, {
        pid: process.pid,
        command: state.label,
        since: new Date().toISOString(),
        lease: '',
        priority: state.priority,
      })
      held.add(file)
      const slots = state.files.length
      giveBack(state)
      return { head, ticket, slots }
    })
    if (!handed) {
      beat(state)
      continue
    }
    const { head, ticket, slots } = handed
    state.log(
      `lock: ${state.label} [${state.priority}]: gives its ${slots} slots to pid ${head.holder.pid} (${head.holder.command}) [${head.holder.priority}] between two units`,
    )
    const t0 = Date.now()
    await wait(state, ticket)
    state.log(
      `lock: ${state.label}: has its ${state.files.length} slots back after ${Math.round((Date.now() - t0) / 1000)}s`,
    )
    yielded = true
  }
  return yielded
}

let running = 0
let pausing: Promise<boolean> | undefined
let idle: (() => void) | undefined

/**
 * Runs `work` as one unit of this process's work. Units may run side by side: when a higher
 * priority waits, new units wait, the running ones finish, and the slots are given back once
 * (`yieldIfWanted`) before the units go on.
 */
export async function unit<T>(work: () => Promise<T>): Promise<T> {
  for (;;) {
    if (pausing) {
      if (!(await pausing)) break
      continue
    }
    if (!wanted()) {
      for (const state of targets()) beat(state)
      break
    }
    pausing = (async () => {
      // New units wait on `pausing`, so the running ones only finish: `idle` comes once.
      if (running) await new Promise<void>((done) => (idle = done))
      return yieldIfWanted()
    })().finally(() => (pausing = undefined))
  }
  running++
  try {
    return await work()
  } finally {
    running--
    if (!running) {
      idle?.()
      idle = undefined
    }
  }
}

/** The environment that lets a child process borrow the slots of `lease`. */
export function lendEnv(lease: Lease): Record<string, string> {
  const lent = [...lenders(), lease.id]
  return { BASE_UI_LOCK_LENT: lent.join(',') }
}

if (import.meta.main) {
  const [verb, ...rest] = process.argv.slice(2)
  if (verb === 'status') {
    const list = holders()
    const waiting = waiters()
    console.log(`${DIR}: ${SLOTS} slots`)
    for (const line of describeAll(list)) console.log(`  held: ${line}`)
    for (const { holder } of waiting)
      console.log(
        `  waiting: pid ${holder.pid} (${holder.command}) [${holder.priority ?? 'no priority: lowest'}] since ${new Date(holder.since).toLocaleTimeString('en-GB')}`,
      )
    if (!list.length && !waiting.length) console.log('  free')
  } else if (verb === 'hold') {
    const dash = rest.indexOf('--')
    const own = dash === -1 ? [] : rest.slice(0, dash)
    const child = dash === -1 ? rest : rest.slice(dash + 1)
    const i = own.indexOf('--slots')
    const count = i === -1 ? SLOTS : Number(own[i + 1])
    const p = own.indexOf('--priority')
    const priority = p === -1 ? priorityOf('standalone') : (own[p + 1] as Priority)
    if (!child.length || !PRIORITIES.includes(priority)) {
      console.error(
        `Usage: bun scripts/ui/lib/lock.ts hold [--slots n] [--priority ${PRIORITIES.join('|')}] -- <command>`,
      )
      process.exit(2)
    }
    const holding = await acquire(count, { label: `hold: ${child.join(' ')}`, priority })
    process.stderr.write(
      `lock: holding ${holding.slots} of ${SLOTS} slots for ${child.join(' ')}\n`,
    )
    const run = spawn(child[0], child.slice(1), {
      stdio: 'inherit',
      env: { ...process.env, ...lendEnv(holding) },
    })
    run.on('close', (code, signal) => {
      holding.release()
      process.exit(code ?? (signal ? 1 : 0))
    })
  } else {
    console.error(
      'Usage: bun scripts/ui/lib/lock.ts status | hold [--slots n] [--priority p] -- <command>',
    )
    process.exit(2)
  }
}
