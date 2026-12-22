import { documentHeaders, HEADER_WRITES } from "../shared/document-headers.ts"
import { CDN_CACHE_HEADERS } from "../shared/shells.ts"
import { varyWith } from "../shared/vary.ts"
import { markNoStore, refuseReadPage } from "./cache.ts"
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

/** Runs a memoized call of `event`, so that what it says of caches is kept with it for a read of the page that joins it. */
export function trackCall<T>(event: HamurEvent, call: () => Promise<T>): Promise<T> {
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
 * counts as one of that read: the page leaves the caches when the call did, and what the call said of its own answer is taken back.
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
}

const lastChanges = new WeakMap<HamurEvent, Map<string, HeaderChange>>()

function noteChange(event: HamurEvent, name: string, before: string | null, after: string | null): void {
  if (before === after) return
  let last = lastChanges.get(event)
  if (!last) lastChanges.set(event, (last = new Map()))
  const below = last.get(name)
  const change: HeaderChange = { event, name, before, after, ...(below?.after === before ? { below } : {}) }
  last.set(name, change)
  for (const run of withCallers(currentRuns(event))) run.own.push(change)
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
  if (value === null) documentHeaders(headers).delete(name)
  else documentHeaders(headers).set(name, value)
}

const guarded = new WeakSet<HamurEvent>()

/** The events a `Headers` was given to, and the one it was given to last. */
interface Place {
  events: WeakSet<HamurEvent>
  last: HamurEvent
}
const places = new WeakMap<Headers, Place>()

/**
 * From now on a header that a read of the page writes on `event.response`, or in a `Headers` or a response it puts in its place,
 * reaches the document only when it does not describe the handler's own answer. A `private`, `no-store`, `no-cache` or zero
 * lifetime of a read takes the whole document out of every cache instead, and a `vary` adds its names to those the others wrote.
 * What another call writes is noted with it. The headers stay the object they are, so code that holds them from before writes where
 * it did.
 */
export function guardReadHeaders(event: HamurEvent): void {
  if (guarded.has(event)) return
  guarded.add(event)
  guardResponse(event, event.response)
  intercept(event, "response", (next, current) => {
    if (next === current) return next
    // the object given may serve another request too, so the event keeps one of its own over it
    const own: HamurEvent["response"] = {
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
      headers: admitted(event, next.headers ?? current.headers, current.headers),
    }
    guardResponse(event, own)
    return own
  })
}

function guardResponse(event: HamurEvent, response: HamurEvent["response"]): void {
  guardHeaders(event, response.headers)
  intercept(response, "headers", (next, current) => {
    if (next === current) return next
    const headers = admitted(event, next, current)
    guardHeaders(event, headers)
    return headers
  })
}

/** Puts `take` before each write of `target[key]`, whose own accessor, when it has one, still holds the value. */
function intercept<T extends object, K extends keyof T>(target: T, key: K, take: (next: T[K], current: T[K]) => T[K]) {
  const accessor = Object.hasOwn(target, key)
    ? undefined
    : Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target) as object, key)
  let value = target[key]
  Object.defineProperty(target, key, {
    configurable: true,
    enumerable: true,
    get: () => value,
    set(next: T[K]) {
      value = take(next, value)
      accessor?.set?.call(target, value)
    },
  })
}

/** The event a write on headers at `place` is for: the one whose code runs, else the last they were given to. */
function writtenFor({ events, last }: Place): HamurEvent {
  const store = requestStore()
  if (!store) return last
  for (const { event } of withCallers(store.run ? [store.run] : [])) if (events.has(event)) return event
  return store.event && events.has(store.event) ? store.event : last
}

/** Guards the writes on `headers`. Where they are not the headers of the event, a read put them there and its page has a copy: a write reaches both. */
function guardHeaders(event: HamurEvent, headers: Headers): void {
  const place = places.get(headers)
  if (place) {
    place.events.add(event)
    place.last = event
    return
  }
  const placed: Place = { events: new WeakSet([event]), last: event }
  places.set(headers, placed)
  const own = {
    set: headers.set.bind(headers),
    append: headers.append.bind(headers),
    delete: headers.delete.bind(headers),
  }
  const write = (kind: "set" | "append" | "delete", name: string, value: string) => {
    const put = () => (kind === "delete" ? own.delete(name) : own[kind](name, value))
    const on = writtenFor(placed)
    const document = on.response.headers
    if (document !== headers) {
      put()
      if (copies.get(document) !== headers) return
      if (kind === "delete") document.delete(name)
      else document[kind](name, value)
      return
    }
    const key = String(name).toLowerCase()
    const life = kind !== "delete" && isLife(on, key) && keptByNone(key, String(value))
    if (inPageRead(on)) {
      if (life) markNoStore(on)
      if (isOwn(on, key)) return
      if (key !== "vary") return put()
      if (kind !== "delete") own.set(key, varyWith(headers.get(key), namesOf(String(value))))
      return
    }
    const before = headers.get(key)
    put()
    if (isOwn(on, key)) noteChange(on, key, before, headers.get(key))
    if (life) noteCallNoStore(on)
  }
  const define = (key: PropertyKey, value: unknown) =>
    Object.defineProperty(headers, key, { configurable: true, value })
  define(HEADER_WRITES, own)
  define("set", (name: string, value: string) => write("set", name, value))
  define("append", (name: string, value: string) => write("append", name, value))
  define("delete", (name: string) => write("delete", name, ""))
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
    for (const name of ownNames(event)) noteChange(event, name, current.get(name), next.get(name))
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
