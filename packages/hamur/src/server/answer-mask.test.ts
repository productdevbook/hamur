import { afterAll, beforeAll, expect, test } from "bun:test"
import { after, onDispose } from "./after.ts"
import { ANSWER_ORDER, ANSWER_PLACES, ask, noAnswerSteps, SEGMENTS, type AnswerStepName } from "./answer-mask.ts"
import {
  bypassCache,
  cachedHandler,
  cacheFork,
  keepUnstored,
  leaveCache,
  markCacheBypass,
  markNoStore,
  noStore,
  noteAccessRule,
} from "./cache.ts"
import { flushSignedCookies, setCookie } from "./cookie.ts"
import { configureAppKey } from "./crypto/app-key.ts"
import { armDeadline, clearDeadline } from "./deadline.ts"
import { DRAFT_COOKIE, draftValue, readDraftMode } from "./draft.ts"
import { createEvent, eventInternals, type HamurEvent } from "./event.ts"
import { runHandler } from "./handler.ts"
import { adoptSessionHeaderUse, useSession } from "./session.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "./storage/index.ts"
import { getRequestId } from "./telemetry/request-id.ts"

const password = "a-password-that-is-32-chars-long"
const BUILD = { buildId: "0123456789abcdef", dev: false, path: "/" }
const silent = { dev: false, warn: () => {} }
const NAMES: readonly AnswerStepName[] = SEGMENTS.flatMap((segment) => ANSWER_ORDER[segment])

beforeAll(() => {
  configureAppKey(btoa(String.fromCharCode(...new Uint8Array(32).fill(7))), silent)
  mountStorage("marks", memoryDriver())
})
afterAll(async () => {
  configureAppKey(undefined, silent)
  await unmountStorage("marks")
})

function served(headers: Record<string, string> = {}): HamurEvent {
  const event = createEvent(new Request("http://localhost/a", { headers }))
  eventInternals(event).masks = noAnswerSteps()
  return event
}

const askedOf = (event: HamurEvent) => {
  const masks = eventInternals(event).masks!
  return NAMES.filter((name) => masks[ANSWER_PLACES[name].segment] & ANSWER_PLACES[name].bit)
}

async function draftCookie(): Promise<string> {
  const event = createEvent(new Request("http://localhost/a"))
  const value = draftValue({ ...BUILD, enabled: false }, Math.floor(Date.now() / 1000), 60)
  setCookie(event, DRAFT_COOKIE, value, { signed: true })
  await flushSignedCookies(event)
  return event.response.headers.getSetCookie()[0]!.split(";")[0]!
}

test("each step has a bit of its own in its segment", () => {
  expect(new Set(NAMES).size).toBe(NAMES.length)
  for (const segment of SEGMENTS) {
    const bits = NAMES.filter((name) => ANSWER_PLACES[name].segment === segment).map((name) => ANSWER_PLACES[name].bit)
    expect(bits).toEqual(ANSWER_ORDER[segment].map((_name, index) => 1 << index))
  }
})

test("asking adds the step to its segment alone, and on an event the app handler did not make does nothing", () => {
  const event = served()
  ask(event, "nonce")
  ask(event, "request id")
  ask(event, "nonce")
  expect(askedOf(event)).toEqual(["nonce", "request id"])
  const plain = createEvent(new Request("http://localhost/a"))
  ask(plain, "nonce")
  expect(eventInternals(plain).masks).toBeUndefined()
})

const WRITERS: Record<string, [(event: HamurEvent) => unknown, AnswerStepName[]]> = {
  "setCookie with signed": [(event) => setCookie(event, "a", "1", { signed: true }), ["sessions"]],
  "a storage session": [(event) => useSession(event, { password, maxAge: 60, storage: "marks" }), ["sessions"]],
  "a header session": [(event) => useSession(event, { password, header: "x-session" }), ["session header use"]],
  "a header session of a cache fork": [
    async (event) => {
      const fork = cacheFork(event, [])
      await useSession(fork, { password, header: "x-session" })
      adoptSessionHeaderUse(event, fork)
    },
    ["session header use"],
  ],
  "a cache bypass with a status header": [(event) => markCacheBypass(event, true), ["bypass status"]],
  "a cached handler that answered": [
    (event) =>
      runHandler(
        cachedHandler(() => "a", { maxAge: 60, base: "marks" }),
        event,
      ),
    ["cdn cache control"],
  ],
  markNoStore: [markNoStore, ["cdn tags"]],
  noStore: [noStore, ["cdn tags"]],
  bypassCache: [bypassCache, ["cdn tags"]],
  leaveCache: [(event) => leaveCache(event, "read a cookie"), ["cdn tags"]],
  keepUnstored: [keepUnstored, ["cdn tags"]],
  noteAccessRule: [(event) => noteAccessRule(event, () => "a rule"), ["cdn tags"]],
  getRequestId: [getRequestId, ["request id"]],
  "event.log": [(event) => event.log, ["request id"]],
  armDeadline: [
    (event) => {
      armDeadline(event, 60)
      clearDeadline(event)
    },
    ["deadline body"],
  ],
  after: [(event) => after(event, () => {}), ["after work"]],
  onDispose: [(event) => onDispose(event, () => {}), ["after work"]],
}

for (const [name, [write, steps]] of Object.entries(WRITERS))
  test(`${name} asks for ${steps.join(", ")}`, async () => {
    const event = served()
    await write(event)
    expect(askedOf(event)).toEqual(steps)
  })

test("a draft request asks for the step that keeps its answer out of the CDN, and a request without the cookie does not", async () => {
  const draft = served({ cookie: await draftCookie() })
  expect((await readDraftMode(draft, BUILD)).enabled).toBe(true)
  expect(askedOf(draft)).toEqual(["cdn tags"])
  const other = served()
  await readDraftMode(other, BUILD)
  expect(askedOf(other)).toEqual([])
})
