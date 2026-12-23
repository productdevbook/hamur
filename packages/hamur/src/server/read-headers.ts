import { HEADER_WRITES } from "../shared/document-headers.ts"
import { CDN_CACHE_HEADERS } from "../shared/shells.ts"
import { varyWith } from "../shared/vary.ts"
import { markNoStore, noteRunChecks, refuseReadPage } from "./cache.ts"
import {
  currentRuns,
  endRun,
  inPageRead,
  noteNoStore,
  requestStore,
  startRun,
  withCallers,
  withinRun,
  type CallRun,
  type HeaderChange,
} from "./context.ts"
import { eventInternals, type HamurEvent } from "./event.ts"

/** The headers that say how long an answer may be kept, and by whom, beside the one of the preset's CDN. */
const LIFE: ReadonlySet<string> = /* @__PURE__ */ new Set(["cache-control", "x-accel-expires", ...CDN_CACHE_HEADERS])

/** What a handler says of its own answer beside its life, which is not the document. */
const OWN_ANSWER: ReadonlySet<string> = /* @__PURE__ */ new Set([
  "expires",
  "age",
  "etag",
  "last-modified",
  "content-type",
  "content-length",
  "content-encoding",
  "content-range",
  "content-location",
  "content-disposition",
  "content-digest",
])

const KEPT_BY_NONE = /(^|[\s,])(private|no-store|no-cache)([\s,=]|$)/i
const SHARED_AGE = /(?:^|[\s,])s-maxage\s*=\s*"?(-?\d+)/i
const AGE = /(?:^|[\s,])max-age\s*=\s*"?(-?\d+)/i

const cdnHeader = (event: HamurEvent) => eventInternals(event).settings.cdnCacheHeader?.toLowerCase()
const isLife = (event: HamurEvent, name: string) => LIFE.has(name) || name === cdnHeader(event)
const isOwn = (event: HamurEvent, name: string) => OWN_ANSWER.has(name) || isLife(event, name)
const ownNames = (event: HamurEvent) => [...new Set([...LIFE, cdnHeader(event) ?? "cache-control", ...OWN_ANSWER])]

/** Whether `value` of a life header lets no shared cache answer with it unasked; a zero lifetime is stale at once (RFC 9111 §4.2). */
function keptByNone(name: string, value: string): boolean {
  if (name === "x-accel-expires") return /^\s*@?0+\s*$/.test(value)
  if (KEPT_BY_NONE.test(value)) return true
  const age = SHARED_AGE.exec(value) ?? AGE.exec(value)
  return age !== null && Number(age[1]) <= 0
}

const namesOf = (vary: string): string[] =>
  vary
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean)

const runOf = new WeakMap<Promise<unknown>, CallRun>()

/** Runs a memoized call of `event`, so that what it says of caches is kept with it for a read of the page that joins it. An app whose pages have no reads just runs it. */
export function trackCall<T>(event: HamurEvent, call: () => Promise<T>): Promise<T> {
  if (!eventInternals(event).settings.pageReads) return call()
  guardReadHeaders(event)
  const run = startRun(event)
  const end = () => endRun(run)
  let pending: Promise<T>
  try {
    pending = withinRun(run, call)
  } catch (error) {
    end()
    throw error
  }
  runOf.set(pending, run)
  pending.then(end, end)
  return pending
}

/**
 * The code running now takes the value of the call `pending`, which another caller began. For a read of a page the call then
 * counts as one of that read: the page leaves the caches when the call did, the handlers with `authorize` it called are the read's too,
 * and what the call said of its own answer is taken back.
 */
export function joinCall(event: HamurEvent, pending: Promise<unknown>): void {
  const run = runOf.get(pending)
  if (!run) return
  const callers = currentRuns(event).filter((caller) => caller !== run)
  if (!callers.length) return
  for (const caller of callers) run.callers.add(caller)
  const reached = withCallers(callers)
  if ([...reached].some(({ page }) => page)) for (const change of [...run.own]) undo(change)
  else for (const caller of reached) if (caller !== run) caller.own.push(...run.own)
  if (run.noStore) for (const page of noteNoStore([event])) refuseReadPage(page)
  if (run.checks) noteRunChecks(callers, run.checks)
}

const lastChanges = new WeakMap<HamurEvent, Map<string, HeaderChange>>()

/** Notes a write of `name`, of an unchanged value too, with the `runs` it belongs to; the document's own belongs to none. */
function noteChange(
  event: HamurEvent,
  name: string,
  before: string | null,
  after: string | null,
  runs: Iterable<CallRun> = withCallers(currentRuns(event)),
): void {
  let last = lastChanges.get(event)
  if (!last) lastChanges.set(event, (last = new Map()))
  const below = last.get(name)
  const change: HeaderChange = { event, name, before, after, ...(below?.after === before ? { below } : {}) }
  last.set(name, change)
  for (const run of runs) run.own.push(change)
}

/** Puts back what `event` said before `change`, unless other code wrote the header since. */
function undo(change: HeaderChange): void {
  const { event, name } = change
  change.undone = true
  const last = lastChanges.get(event)!
  let top = last.get(name)
  const { headers } = event.response
  if (!top || headers.get(name) !== top.after) return
  let value = top.after
  while (top?.undone) {
    value = top.before
    top = top.below
  }
  if (top) last.set(name, top)
  else last.delete(name)
  const place = places.get(headers)
  if (value === null) place?.own.delete(name)
  else place?.own.set(name, value)
}

const guarded = new WeakSet<HamurEvent>()

/** The events an object was given to as `event.response` or its headers. */
interface Place {
  /** Only needed once a different event receives the same object. */
  events?: WeakSet<HamurEvent>
  /** The one it was given to last. */
  last: HamurEvent
  /** Those whose calls still run, noted where nothing says whose code runs. */
  open?: Set<HamurEvent>
}

interface HeadersPlace extends Place {
  /** The object's own writes. */
  own: Pick<Headers, "set" | "append" | "delete">
}

const places = new WeakMap<Headers, HeadersPlace>()
const responsePlaces = new WeakMap<HamurEvent["response"], Place>()

const newPlace = (event: HamurEvent): Place => given({ last: event }, event)

function given(place: Place, event: HamurEvent): Place {
  if (place.last !== event) {
    place.events ??= new WeakSet([place.last])
    place.events.add(event)
    place.last = event
  }
  if (place.open) for (const other of place.open) if (!currentRuns(other).length) place.open.delete(other)
  if (!requestStore()) (place.open ??= new Set()).add(event)
  return place
}

/** The event a write on the object at `place` is for: the one whose code runs, else the last it was given to. */
function writtenFor({ events, last }: Place): HamurEvent {
  if (!events) return last
  const store = requestStore()
  if (!store) return last
  for (const { event } of withCallers(store.run ? [store.run] : [])) if (events.has(event)) return event
  return store.event && events.has(store.event) ? store.event : last
}

/**
 * From now on a header that a read of the page writes on `event.response`, or in a `Headers` or a response it puts in its place,
 * reaches the document only when it does not describe the handler's own answer. A `private`, `no-store`, `no-cache` or zero
 * lifetime of a read takes the whole document out of every cache instead, and a `vary` adds its names to those the others wrote.
 * What another call writes is noted with it. Outside a read each object stays the one it is and holds what is written on it.
 */
export function guardReadHeaders(event: HamurEvent): void {
  if (guarded.has(event)) return
  guarded.add(event)
  let value = event.response
  const kept = keptIn(event, "response")
  guardResponse(event, value)
  Object.defineProperty(event, "response", {
    configurable: true,
    enumerable: true,
    get: () => value,
    set(next: HamurEvent["response"]) {
      if (next === value) return
      const { headers } = value
      if (inPageRead(event)) value = copied(event, next, headers)
      else {
        next.headers ??= headers
        admitted(event, next.headers, headers)
        value = next
      }
      guardResponse(event, value)
      kept?.(value)
    },
  })
}

/** Gives a value to the accessor `target` inherits for `key`, when it has one, which an own property in its place would hide. */
function keptIn<T extends object, K extends keyof T>(target: T, key: K): ((value: T[K]) => void) | undefined {
  if (Object.hasOwn(target, key)) return undefined
  const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target) as object, key)?.set
  return set && ((value) => void set.call(target, value))
}

/** The responses a read put in place, by the one its page has over them. */
const responseCopies = new WeakMap<HamurEvent["response"], HamurEvent["response"]>()

/** A response of the page over `next`, which a read put in place and which may serve another request too. */
function copied(event: HamurEvent, next: HamurEvent["response"], current: Headers): HamurEvent["response"] {
  const copy: HamurEvent["response"] = {
    get status() {
      return next.status
    },
    set status(status) {
      next.status = status
    },
    get statusText() {
      return next.statusText
    },
    set statusText(statusText) {
      next.statusText = statusText
    },
    headers: admitted(event, next.headers ?? current, current),
  }
  responseCopies.set(copy, next)
  guardResponse(event, next)
  return copy
}

function guardResponse(event: HamurEvent, response: HamurEvent["response"]): void {
  if (response.headers) guardHeaders(event, response.headers)
  const known = responsePlaces.get(response)
  if (known) return void given(known, event)
  if (Object.isSealed(response)) return
  const place = newPlace(event)
  responsePlaces.set(response, place)
  let value = response.headers
  const kept = keptIn(response, "headers")
  Object.defineProperty(response, "headers", {
    configurable: true,
    enumerable: true,
    get: () => value,
    set(next: Headers) {
      const on = writtenFor(place)
      if (on.response === response) {
        if (next === value) return
        value = admitted(on, next, value)
        guardHeaders(on, value)
      } else {
        value = next
        if (responseCopies.get(on.response) === response) on.response.headers = next
      }
      kept?.(value)
    },
  })
}

/** Guards the writes on `headers`. Where they are not the headers of the event, a read put them there and its page has a copy: a write reaches both. */
function guardHeaders(event: HamurEvent, headers: Headers): void {
  const known = places.get(headers)
  if (known) return void given(known, event)
  if (!Object.isExtensible(headers)) return
  const own = {
    set: headers.set.bind(headers),
    append: headers.append.bind(headers),
    delete: headers.delete.bind(headers),
  }
  const place: HeadersPlace = { ...newPlace(event), own }
  places.set(headers, place)
  const put = (kind: keyof typeof own, name: string, value: string) =>
    kind === "delete" ? own.delete(name) : own[kind](name, value)
  const write = (kind: keyof typeof own, name: string, value: string) => {
    const on = writtenFor(place)
    const key = String(name).toLowerCase()
    const life = kind !== "delete" && isLife(on, key) && keptByNone(key, String(value))
    // nothing says whose code runs, so each request that shares the object may have written it
    if (life && place.open && !requestStore()) for (const other of place.open) if (other !== on) noteCallNoStore(other)
    const document = on.response.headers
    if (document !== headers) {
      put(kind, name, value)
      if (copies.get(document) !== headers) return
      if (kind === "delete") document.delete(name)
      else document[kind](name, value)
      return
    }
    if (inPageRead(on)) {
      if (life) markNoStore(on)
      if (isOwn(on, key)) return
      if (key !== "vary") put(kind, name, value)
      else if (kind !== "delete") own.set(key, varyWith(headers.get(key), namesOf(String(value))))
      return
    }
    const before = headers.get(key)
    put(kind, name, value)
    if (isOwn(on, key)) noteChange(on, key, before, headers.get(key))
    if (life) noteCallNoStore(on)
  }
  /** What the document itself writes, which no read takes back. */
  const say = (kind: keyof typeof own, name: string, value: string) => {
    const on = writtenFor(place)
    const key = String(name).toLowerCase()
    const before = headers.get(key)
    put(kind, name, value)
    if (on.response.headers === headers && isOwn(on, key)) noteChange(on, key, before, headers.get(key), [])
  }
  const writes = (to: typeof write) => ({
    set: (name: string, value: string) => to("set", name, value),
    append: (name: string, value: string) => to("append", name, value),
    delete: (name: string) => to("delete", name, ""),
  })
  const define = (key: PropertyKey, value: unknown) =>
    Object.defineProperty(headers, key, { configurable: true, value })
  define(HEADER_WRITES, writes(say))
  const methods = writes(write)
  define("set", methods.set)
  define("append", methods.append)
  define("delete", methods.delete)
}

/** The headers a read put in place, by the copy its page has of them. */
const copies = new WeakMap<Headers, Headers>()

/** A call that is not of a read said it of its answer: its own header stands, and a page whose read joined the call leaves the caches. */
function noteCallNoStore(event: HamurEvent): void {
  for (const page of noteNoStore([event])) refuseReadPage(page)
}

/** What takes the place of `current`: for a read a copy, without what `next` says of its own answer and with what `current` says of the document. */
function admitted(event: HamurEvent, next: Headers, current: Headers): Headers {
  if (next === current) return next
  const says = [...LIFE, cdnHeader(event) ?? "cache-control"].some((name) => {
    const value = next.get(name)
    return value !== null && keptByNone(name, value)
  })
  if (!inPageRead(event)) {
    for (const name of ownNames(event)) {
      const [before, after] = [current.get(name), next.get(name)]
      if (before !== after) noteChange(event, name, before, after)
    }
    if (says) noteCallNoStore(event)
    return next
  }
  if (says) markNoStore(event)
  const copy = new Headers(next)
  for (const name of [...ownNames(event), "vary"]) {
    const value = current.get(name)
    if (value === null) copy.delete(name)
    else copy.set(name, value)
  }
  const vary = next.get("vary")
  if (vary !== null) copy.set("vary", varyWith(current.get("vary"), namesOf(vary)))
  copies.set(copy, next)
  guardHeaders(event, next)
  return copy
}
