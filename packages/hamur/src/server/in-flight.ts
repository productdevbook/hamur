import { requestStore } from "./context.ts"
import { callerOf } from "./telemetry/request-id.ts"

let perRequest = false

/**
 * Called by the cloudflare preset. workerd settles a promise only in the request that made it, and a promise of a request that
 * ended never settles, so work in flight is shared within one request there; on Bun and Node the whole process shares it.
 */
export function setRequestScopedFlights(on: boolean): void {
  perRequest = on
}

const PROCESS = {}

/**
 * The owner of work started now, which later calls of the same owner may join: the process on Bun and Node; on Workers the request
 * running now (the outermost event its cache forks and in-process calls were made for, or a task run's store), `undefined` outside one,
 * where nothing is shared.
 */
export function flightOwner(): object | undefined {
  if (!perRequest) return PROCESS
  const store = requestStore()
  let event = store?.event
  if (!event) return store
  const seen = new Set<object>()
  for (let caller = callerOf(event.request); caller && !seen.has(caller); caller = callerOf(event.request)) {
    seen.add(event)
    event = caller
  }
  return event
}

/** The current owner's own `T`, made at its first use; `undefined` where `flightOwner` has none. */
export function perOwner<T>(make: () => T): () => T | undefined {
  const held = new WeakMap<object, T>()
  return () => {
    const owner = flightOwner()
    if (owner === undefined) return undefined
    let value = held.get(owner)
    if (value === undefined) held.set(owner, (value = make()))
    return value
  }
}

/** One promise per key while it runs, which later calls of the same owner join; without an owner every call starts its own. */
export function inFlight<T>(): (key: string, start: () => Promise<T>) => Promise<T> {
  const runsOf = perOwner(() => new Map<string, Promise<T>>())
  return (key, start) => {
    const runs = runsOf()
    const running = runs?.get(key)
    if (running) return running
    const made: Promise<T> = start().finally(() => {
      if (runs?.get(key) === made) runs.delete(key)
    })
    runs?.set(key, made)
    return made
  }
}

/** ms a holder keeps a lock on Workers before a waiter takes it as held by a request that ended. */
export const LOCK_LEASE = 30_000

interface Gate {
  holder: object
  since: number
  queue: Array<(holder: object) => void>
}

/**
 * Runs `work` after every earlier `work` of the same key, in this process. A waiter awaits a promise of its own, which the
 * holder resolves when it hands the lock on, so no request awaits another's promise. On Workers a holder whose request ended never
 * hands it on, so a waiter takes the lock once its holder has kept it `LOCK_LEASE` ms.
 */
export function keyedLock(): <T>(key: string, work: () => Promise<T>) => Promise<T> {
  const gates = new Map<string, Gate>()

  function handOn(key: string, gate: Gate): void {
    const next = gate.queue.shift()
    if (!next) {
      if (gates.get(key) === gate) gates.delete(key)
      return
    }
    const holder = {}
    gate.holder = holder
    gate.since = Date.now()
    next(holder)
  }

  async function turn(key: string, gate: Gate): Promise<object> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const holder = await new Promise<object>((resolve) => {
      gate.queue.push(resolve)
      if (!perRequest) return
      const check = () => {
        if (!gate.queue.includes(resolve)) return
        if (Date.now() - gate.since >= LOCK_LEASE) handOn(key, gate)
        if (gate.queue.includes(resolve)) timer = setTimeout(check, gate.since + LOCK_LEASE - Date.now())
      }
      timer = setTimeout(check, gate.since + LOCK_LEASE - Date.now())
    })
    clearTimeout(timer)
    return holder
  }

  return async (key, work) => {
    let gate = gates.get(key)
    let holder: object
    if (gate) holder = await turn(key, gate)
    else gates.set(key, (gate = { holder: (holder = {}), since: Date.now(), queue: [] }))
    try {
      return await work()
    } finally {
      if (gate.holder === holder) handOn(key, gate)
    }
  }
}

/**
 * The value of `start`, run once per process; concurrent calls share the run and a failed run is retried by the next call. On
 * Workers the calls take turns on a `keyedLock` instead of sharing the promise, so a start whose request ended is run again.
 */
export function once<T>(start: () => Promise<T>): () => Promise<T> {
  let done: { value: T } | undefined
  let shared: Promise<T> | undefined
  const lock = keyedLock()
  return () => {
    if (done) return Promise.resolve(done.value)
    if (perRequest) return lock("", async () => (done ??= { value: await start() }).value)
    // Publish the shared promise before start runs. A plugin can subscribe to readiness during its own setup.
    return (shared ??= Promise.resolve()
      .then(start)
      .then(
        (value) => (done = { value }).value,
        (error: unknown) => {
          shared = undefined
          throw error
        },
      ))
  }
}

/** A set every owner reads: on Workers it holds its values weakly, so what a request that ended left in it goes with that request. */
export class LiveSet<T extends object> {
  private readonly refs = new Set<{ deref(): T | undefined }>()
  private readonly refOf = new WeakMap<T, { deref(): T | undefined }>()
  private readonly collected =
    typeof FinalizationRegistry === "function"
      ? new FinalizationRegistry<{ deref(): T | undefined }>((ref) => this.refs.delete(ref))
      : undefined

  add(value: T): void {
    if (this.refOf.has(value)) return
    const ref = perRequest ? new WeakRef(value) : { deref: () => value }
    this.refs.add(ref)
    this.refOf.set(value, ref)
    if (perRequest) this.collected?.register(value, ref, ref)
  }

  delete(value: T): boolean {
    const ref = this.refOf.get(value)
    if (!ref) return false
    this.refOf.delete(value)
    this.collected?.unregister(ref)
    return this.refs.delete(ref)
  }

  get size(): number {
    let size = 0
    for (const _ of this) size++
    return size
  }

  *[Symbol.iterator](): IterableIterator<T> {
    for (const ref of this.refs) {
      const value = ref.deref()
      if (value) yield value
      else this.refs.delete(ref)
    }
  }
}
