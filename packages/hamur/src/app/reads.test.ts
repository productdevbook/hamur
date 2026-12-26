import { afterEach, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { markSettled, settledOf, type Settled } from "../shared/deferred.ts"
import { createSlowWatch } from "../shared/dev-warnings.ts"
import type { ReadRecord } from "../shared/page-reads.ts"
import { parse, type DeferredRead } from "../shared/serialize.ts"
import { decided, deciding } from "./deciding.ts"
import { devReads, setDevStaleTime } from "./dev-reads.ts"
import { setDevWarnings } from "./dev-warn.ts"
import { createError } from "./error.ts"
import { asyncDataKey } from "./async-data.ts"
import { isPastCache } from "./function-page.ts"
import { param, read, searchParam, type ReadContext, type Reads } from "./read.ts"
import {
  createPageReads,
  isNamed,
  redirectHold,
  statusNote,
  type EarlyRuns,
  type PageReads,
  type ReadsRequest,
} from "./reads.ts"
import { hrefRedirect, redirect } from "./redirect.ts"
import type { LayoutLoader, LazyRoute } from "./routes.ts"

interface Call {
  fresh: boolean
  input: unknown
  signal: AbortSignal
  answer(value: unknown): void
  fail(error: unknown): void
}

function setup() {
  let time = 0
  const calls: Call[] = []
  const get = Object.assign(
    (input: unknown, init?: unknown) => {
      const { promise, resolve, reject } = Promise.withResolvers<unknown>()
      calls.push({
        fresh: isPastCache(),
        input,
        signal: (init as { signal: AbortSignal }).signal,
        answer: resolve,
        fail: reject,
      })
      return promise
    },
    { id: "get" },
  )
  const reads = { post: read(get, { id: param("id") }) } as unknown as Reads
  const records = { post: { h: "get", i: { id: { "~p": "id" } } } }
  const route = (name: string, levelReads = reads, levelRecords: Record<string, ReadRecord> = records): LazyRoute => ({
    name,
    path: "/:id",
    children: [],
    component: async () => ({ default: name, reads: levelReads }),
    reads: levelRecords,
  })
  const team: LayoutLoader = Object.assign(async () => ({ default: "layout", reads }), { reads: records })
  const engine = createPageReads({ routes: [], baseURL: "/", origin: "http://localhost/", now: () => time })
  const request = (id: string, more: Partial<ReadsRequest> = {}): ReadsRequest => {
    const url = new URL(`http://localhost/${id}`)
    return {
      chain: [route("page")],
      layouts: { team },
      place: { params: { id }, search: {}, path: `/${id}` },
      url,
      shown: url,
      signal: new AbortController().signal,
      ...more,
    }
  }
  const reuse = { screen: true, staleTime: 100, background: false }
  const called = async (count: number) => {
    while (calls.length < count) await Bun.sleep(1)
    return calls[count - 1]!
  }
  return {
    engine,
    calls,
    called,
    route,
    get,
    request,
    reuse,
    at: (now: number) => void (time = now),
  }
}

const NONE = { type: "data" } as const

/** The renewals of `group` so far; one of a lazy read still on its way comes later. */
function renewals(group: PageReads): PageReads[] {
  const all: PageReads[] = []
  group.renew(new AbortController().signal, (again) => all.push(again))
  return all
}

test("reads of one key share a call, which ends when the last reader lets go", async () => {
  const { engine, calls, called, request, route } = setup()
  const [first, second] = [new AbortController(), new AbortController()]
  const chain = [route("above"), route("page")]
  engine.open(request("1", { chain, layout: "team", signal: first.signal }))
  const other = engine.open(request("1", { signal: second.signal }))!
  const { signal, answer } = await called(1)
  first.abort()
  expect(signal.aborted).toBe(false)
  answer("one")
  expect(await other.join(NONE)).toEqual({ type: "data", reads: { page: { post: "one" } } })
  expect(calls).toHaveLength(1)

  const left = new AbortController()
  const waiting = engine.open(request("2", { signal: left.signal }))!.join(NONE)
  waiting.catch(() => {})
  const next = await called(2)
  left.abort()
  expect(next.signal.aborted).toBe(true)
  await expect(waiting).rejects.toThrow()
})

test("a run sent before a drop is neither joined nor stored, and its page reads again", async () => {
  const { engine, called, request, reuse } = setup()
  const before = engine.open(request("1", { reuse }))!
  const first = await called(1)
  engine.drop()
  const after = engine.open(request("1", { reuse }))!
  const second = await called(2)
  first.answer("before")
  second.answer("after")
  const expected = { page: { post: "after" } }
  expect(await after.join(NONE)).toMatchObject({ reads: expected })
  const joined = before.join(NONE)
  ;(await called(3)).answer("after")
  expect(await joined).toMatchObject({ reads: expected })
})

test("a value of before a drop is not kept, also when it was on screen", async () => {
  const { engine, calls, called, request, reuse } = setup()
  const group = engine.open(request("1", { reuse }))!
  ;(await called(1)).answer("one")
  await group.join(NONE)
  engine.drop()
  expect(group.outdated()).toBe(true)
  engine.show([group], { page: {} }, "key", 1000)
  engine.open(request("1", { reuse: { ...reuse, historyKey: "key" } }))
  await called(2)
  expect(calls).toHaveLength(2)
})

test("the screen, the history entry and staleTime decide what is taken; background shows an old value and renews it", async () => {
  const { engine, calls, called, request, reuse, at } = setup()
  const shows = async (id: string, count: number, key: string) => {
    const group = engine.open(request(id, { reuse }))!
    ;(await called(count)).answer(`post ${id}`)
    const { reads } = (await group.join(NONE)) as { reads: unknown }
    engine.show([group], reads, key, 1000)
  }
  await shows("1", 1, "a")
  at(500)
  const same = engine.open(request("1", { reuse }))!
  expect(await same.join(NONE)).toMatchObject({ reads: { page: { post: "post 1" } } })
  await shows("2", 2, "b")
  const restored = engine.open(request("1", { reuse: { ...reuse, historyKey: "a" } }))!
  expect(await restored.join(NONE)).toMatchObject({ reads: { page: { post: "post 1" } } })
  expect(renewals(restored)).toEqual([])
  expect(calls).toHaveLength(2)

  const old = engine.open(request("1", { reuse: { ...reuse, background: true } }))!
  expect(await old.join(NONE)).toMatchObject({ reads: { page: { post: "post 1" } } })
  expect(calls).toHaveLength(2)
  const again = renewals(old)[0]!
  ;(await called(3)).answer("newer")
  expect(await again.join(NONE)).toMatchObject({ reads: { page: { post: "newer" } } })

  engine.open(request("1", { reuse }))
  await called(4)
})

test("every old value whose read is refused is forgotten, not only the first", async () => {
  const { engine, called, request, reuse, route, get, at } = setup()
  const both = { post: read(get, { id: param("id") }), list: read(get, { page: searchParam("page") }) }
  const records = { post: { h: "get", i: { id: { "~p": "id" } } }, list: { h: "get", i: { page: { "~s": "page" } } } }
  const chain = [route("page", both as unknown as Reads, records)]
  const first = engine.open(request("1", { chain, reuse }))!
  ;(await called(1)).answer("post")
  ;(await called(2)).answer("list")
  engine.show([first], ((await first.join(NONE)) as { reads: unknown }).reads, "a", 1000)
  engine.show([], {}, "b", 1000)
  at(500)
  const background = { ...reuse, background: true }
  const old = engine.open(request("1", { chain, reuse: background }))!
  expect(await old.join(NONE)).toMatchObject({ reads: { page: { post: "post", list: "list" } } })
  const again = renewals(old)[0]!
  ;(await called(3)).fail(createError({ status: 403 }))
  ;(await called(4)).fail(createError({ status: 403 }))
  expect(await again.join(NONE)).toMatchObject({ type: "error", route: "page" })
  engine.open(request("1", { chain, reuse: background }))
  await called(6)
})

test("a value taken before a read of its key was refused does not come back to the screen", async () => {
  const { engine, called, request, reuse, route, at } = setup()
  const chain = [route("above")]
  const first = engine.open(request("1", { chain, reuse }))!
  ;(await called(1)).answer("one")
  const { reads } = (await first.join(NONE)) as { reads: unknown }
  engine.show([first], reads, "a", 1000)
  at(10)
  const taken = engine.open(request("1", { chain, reuse }))!
  const slot = engine.open(request("1", { chain: [route("slot")] }))!
  ;(await called(2)).fail(createError({ status: 403 }))
  expect(await slot.join(NONE)).toMatchObject({ type: "error" })
  await taken.join(NONE)
  engine.show([taken], reads, "b", 1000)
  engine.open(request("1", { chain, reuse }))
  await called(3)
})

test("a payload file's value is taken for its page and restored with its history entry; a page elsewhere reads it again", async () => {
  const { engine, calls, called, request, reuse } = setup()
  const file = { ...NONE, reads: { page: { post: "built" } } }
  const group = engine.open(request("1", { reuse, file }))!
  const answer = (await group.join(file)) as { reads: unknown }
  expect(answer.reads).toEqual({ page: { post: "built" } })
  expect(calls).toHaveLength(0)
  engine.show([group], answer.reads, "a", 1000)
  engine.show([], {}, "b", 1000)
  const restored = engine.open(request("1", { reuse: { ...reuse, historyKey: "a" } }))!
  expect(await restored.join(NONE)).toMatchObject({ reads: answer.reads })
  expect(calls).toHaveLength(0)
  engine.open(request("1", { reuse }))
  await called(1)
})

test("a value of the build on screen is taken by a page its file covers, until a drop, and by no other, not even as an old one", async () => {
  const { engine, calls, called, request, reuse } = setup()
  const file = { ...NONE, reads: { page: { post: "built" } } }
  const group = engine.open(request("1", { reuse, file }))!
  engine.show([group], file.reads, "a", 1000)
  const covered = engine.open(request("1", { reuse, covered: true }))!
  expect(await covered.join(NONE)).toMatchObject({ reads: file.reads })
  expect(calls).toHaveLength(0)
  engine.open(request("1", { reuse: { ...reuse, background: true } }))
  await called(1)
  engine.drop()
  expect(covered.outdated()).toBe(true)
  expect(group.outdated()).toBe(false)
})

test("a page that drops the cache on every read opens with the last value, which is not kept and is read once more", async () => {
  const { engine, calls, called, request, reuse } = setup()
  const always = async (group: { join(page: typeof NONE): Promise<unknown> }, from: number) => {
    const joined = group.join(NONE)
    for (let count = from; count < from + 6; count++) {
      const call = await called(count)
      engine.drop()
      call.answer(`value ${count}`)
    }
    return (await joined) as { reads: unknown }
  }
  const group = engine.open(request("1", { reuse }))!
  const { reads } = await always(group, 1)
  expect(reads).toEqual({ page: { post: "value 6" } })
  expect(group.outdated()).toBe(false)
  engine.show([group], reads, "a", 1000)
  const again = renewals(group)[0]!
  expect((await always(again, 7)).reads).toEqual({ page: { post: "value 12" } })
  expect(renewals(again)).toEqual([])
  expect(calls).toHaveLength(12)
  engine.open(request("1", { reuse: { ...reuse, historyKey: "a" } }))
  await called(13)
})

test("a redirect of a call ends the page with the URL the server gave; its status is the page's", async () => {
  const { engine, called, request } = setup()
  const moved = engine.open(request("1"))!
  const first = await called(1)
  expect(redirectHold(first.signal)!("/posts/2")).toBe(true)
  first.fail(hrefRedirect("/posts/2", { replace: true }))
  expect(await moved.join(NONE)).toEqual({ type: "redirect", to: "/posts/2", replace: true })

  const made = engine.open(request("2"))!
  const second = await called(2)
  statusNote(second.signal)!(202)
  second.answer("made")
  expect(await made.join(NONE)).toMatchObject({ status: 202 })
  expect(redirectHold(new AbortController().signal)).toBeUndefined()
})

test("the first level that fails wins, and a redirect of the page before its reads", async () => {
  const { engine, called, request, route } = setup()
  const failure = new Error("read")
  const chain = [route("above"), route("page")]
  const opened = async (count: number) => {
    const group = engine.open(request(String(count), { chain }))!
    ;(await called(count)).fail(failure)
    return group
  }
  expect(await (await opened(1)).join(NONE)).toMatchObject({ type: "error", error: failure, route: "above" })
  expect(await (await opened(2)).join({ type: "redirect", to: "/x" })).toEqual({ type: "redirect", to: "/x" })
})

test("a layout whose reads name a param the page does not have fails with HAMUR_E3084 and calls nothing", async () => {
  const { engine, calls, request } = setup()
  const place = { params: {}, search: {}, path: "/about" }
  const group = engine.open(request("1", { chain: [], layout: "team", place }))!
  const answer = (await group.join(NONE)) as { type: string; error: { code: string }; route: string }
  expect([answer.type, answer.error.code, answer.route]).toEqual(["error", "HAMUR_E3084", "layout:team"])
  expect(calls).toHaveLength(0)
})

describe("a function of app/", () => {
  const runtimeConfig = { public: { api: "https://api.example" }, app: { baseURL: "/", buildAssetsDir: "/_hamur/" } }

  function functionSetup() {
    const made = setup()
    const { route, request, reuse } = made
    const engine = createPageReads({
      routes: [],
      baseURL: "/",
      origin: "http://localhost/",
      runtimeConfig: () => runtimeConfig as never,
      now: () => 0,
    })
    const contexts: ReadContext[] = []
    const inputs: unknown[] = []
    let answer: (id: string) => unknown = (id) => `post ${id}`
    const load = ({ id }: { id: string }, context: ReadContext) => {
      contexts.push(context)
      inputs.push(id)
      return answer(id)
    }
    const input = { id: param("id") }
    const record: ReadRecord = { code: true, i: { id: { "~p": "id" } } }
    const page = (name: string) => route(name, { post: read(load, input) } as unknown as Reads, { post: record })
    const open = (id: string, name = "page", more: Partial<ReadsRequest> = {}) =>
      engine.open(request(id, { chain: [page(name)], reuse, ...more }))!
    const show = async (id: string, name = "page") => {
      const group = open(id, name)
      const result = await group.join(NONE)
      engine.show([group], (result as { reads: unknown }).reads, id, 1000)
      return result
    }
    return {
      ...made,
      engine,
      load,
      contexts,
      inputs,
      page,
      open,
      show,
      answers: (next: typeof answer) => void (answer = next),
    }
  }

  test("runs with its input, the signal of the run and the public config; its value is kept like a handler's", async () => {
    const { show, contexts, inputs } = functionSetup()
    expect(await show("1")).toEqual({ type: "data", reads: { page: { post: "post 1" } } })
    expect(contexts).toEqual([{ signal: expect.any(AbortSignal), runtimeConfig: runtimeConfig as never }])
    await show("1")
    expect(inputs).toEqual(["1"])
  })

  test("its value is that of its declaration: another page that reads the same function runs it again", async () => {
    const { show, inputs } = functionSetup()
    await show("1")
    await show("1", "other")
    expect(inputs).toEqual(["1", "1"])
  })

  test("the devtools list it with its input, cache state and time", async () => {
    const { show } = functionSetup()
    setDevStaleTime(() => 100)
    await show("1")
    expect(devReads()).toEqual([
      { level: "page", name: "post", input: { id: "1" }, cache: "fresh", ms: expect.any(Number) },
    ])
  })

  test("a page that is left aborts it", async () => {
    const { open, contexts, answers } = functionSetup()
    answers(() => new Promise(() => {}))
    const left = new AbortController()
    const group = open("1", "page", { signal: left.signal })
    group.join(NONE).catch(() => {})
    while (!contexts.length) await Bun.sleep(1)
    left.abort()
    expect(contexts[0]!.signal.aborted).toBe(true)
  })

  test("what it throws fails the page with its level, and a redirect ends it", async () => {
    const { open, answers } = functionSetup()
    const failure = createError({ status: 404 })
    answers(() => Promise.reject(failure))
    expect(await open("1").join(NONE)).toMatchObject({ type: "error", error: failure, route: "page" })
    answers(() => {
      throw redirect("/login")
    })
    expect(await open("2").join(NONE)).toMatchObject({ type: "redirect", to: "/login" })
  })

  test("is named by a refresh once a page has run it: the function and its input, or all its inputs", async () => {
    const { engine, load, show } = functionSetup()
    expect(engine.namesOf([load], undefined)).toEqual([])
    await show("1")
    const runs = (input?: unknown) => {
      const names = engine.namesOf([load], input)
      return engine.keysOf((_, keys) => keys.some((key) => isNamed(names, key))).length
    }
    expect([runs(), runs({ id: "1" }), runs({ id: "2" })]).toEqual([1, 1, 0])
    expect(engine.namesOf([() => {}], undefined)).toEqual([])
  })

  test("a refresh drops its kept values, also when no page ran it before", async () => {
    const { engine, load, show, inputs } = functionSetup()
    await show("1")
    await show("2")
    engine.dropNamed([load], { id: "1" })
    await show("1")
    await show("2")
    expect(inputs).toEqual(["1", "2", "1"])
  })

  test("that a refresh named before it was known gives no value of a run sent before", async () => {
    const { engine, load, inputs, answers, request, route } = functionSetup()
    const code = Promise.withResolvers<object>()
    const late = {
      ...route("page", undefined, { post: { code: true, i: { id: { "~p": "id" } } } }),
      component: () => code.promise as never,
    }
    answers((id) => `${id} of run ${inputs.length}`)
    const joined = engine.open(request("1", { chain: [late] }))!.join(NONE)
    engine.dropNamed([load], undefined)
    code.resolve({ default: "page", reads: { post: read(load, { id: param("id") }) } })
    expect(await joined).toMatchObject({ reads: { page: { post: "1 of run 2" } } })
  })

  test("one whose value the server gave is named once its module is there", async () => {
    const { engine, load, page, request } = functionSetup()
    const { layouts, place } = request("1")
    const reads = { page: { post: "served" } }
    const served = engine.served({ chain: [page("page")], layouts, place }, reads, { sent: 0, file: false, old: false })
    engine.show([served], reads, "a", 1000)
    await engine.noted()
    expect(engine.namesOf([load], undefined)).toHaveLength(1)
  })
})

describe("what a component takes for a key", () => {
  const key = asyncDataKey({ id: "get" }, { id: "1" })

  async function shownSetup() {
    const made = setup()
    const { engine, called, request, reuse } = made
    const offered: Array<[key: string, data: unknown]> = []
    engine.offers((name, { data }) => void offered.push([name, data]))
    const show = async (id: string, value: unknown, sends = true) => {
      const before = made.calls.length
      const group = engine.open(request(id, { reuse }))!
      if (sends) (await called(before + 1)).answer(value)
      const { reads } = (await group.join(NONE)) as unknown as { reads: unknown }
      engine.show([group], reads, id, 1000)
    }
    await show("1", "one")
    return { ...made, show, offered }
  }

  test("is the value on screen, never one that only the cache has", async () => {
    const { engine, show, calls } = await shownSetup()
    expect(engine.valueFor(key)).toEqual({ sent: 0, data: "one" })
    expect([engine.has(key), engine.gives(key)]).toEqual([true, true])
    await show("2", "two")
    expect(engine.valueFor(key)).toBeUndefined()
    await show("1", undefined, false)
    expect(engine.valueFor(key)).toEqual({ sent: 0, data: "one" })
    expect(calls).toHaveLength(2)
  })

  test("is nothing of before a drop, a refresh that named it, or a call that says the handler no longer gives it", async () => {
    const drops: Array<(engine: Awaited<ReturnType<typeof shownSetup>>["engine"]) => void> = [
      (engine) => engine.drop(),
      (engine) => engine.dropNamed([Object.assign(() => {}, { id: "get" })], undefined),
      (engine) => engine.refuse(key, 5, createError({ status: 403 })),
    ]
    for (const drop of drops) {
      const { engine } = await shownSetup()
      drop(engine)
      expect(engine.valueFor(key)).toBeUndefined()
      expect([engine.has(key), engine.gives(key)]).toEqual([true, false])
    }
  })

  test("stays after a call that failed on the network or with a 5xx, and after one sent before the value", async () => {
    const { engine, at } = await shownSetup()
    engine.refuse(key, 5, new TypeError("offline"))
    engine.refuse(key, 5, createError({ status: 503 }))
    engine.refuse(key, -5, createError({ status: 403 }))
    at(10)
    expect(engine.valueFor(key)).toEqual({ sent: 0, data: "one" })
  })

  test("each value that comes on screen is offered, also one a page takes from the cache", async () => {
    const { show, offered } = await shownSetup()
    await show("2", "two")
    await show("1", undefined, false)
    expect(offered).toEqual([
      [key, "one"],
      [asyncDataKey({ id: "get" }, { id: "2" }), "two"],
      [key, "one"],
    ])
  })

  test("a run on its way is joined, and ends when the component is the last to let go", async () => {
    const { engine, called, request } = await shownSetup()
    const two = asyncDataKey({ id: "get" }, { id: "2" })
    const [navigation, component] = [new AbortController(), new AbortController()]
    engine.open(request("2", { signal: navigation.signal }))
    const { signal, answer } = await called(2)
    const joined = engine.valueFor(two)!.join!(component.signal)
    navigation.abort()
    expect(signal.aborted).toBe(false)
    answer("two")
    expect(await joined).toEqual({ sent: 0, data: "two" })
    engine.open(request("3", { signal: new AbortController().signal }))
    const three = engine.valueFor(asyncDataKey({ id: "get" }, { id: "3" }))!.join!(component.signal)
    engine.drop()
    ;(await called(3)).answer("before")
    expect(await three).toBeUndefined()
  })

  test("a prefetch under way is not joined", async () => {
    const { engine, called, request } = await shownSetup()
    engine.open(request("2", { ahead: true } as never))
    await called(2)
    expect(engine.valueFor(asyncDataKey({ id: "get" }, { id: "2" }))).toBeUndefined()
  })

  test("the value a component's call gave shows in the page and is kept, with no call", async () => {
    const { engine, calls, route, show, at } = await shownSetup()
    at(20)
    const group = engine.refresh({
      chain: [route("page")],
      shown: new URL("http://localhost/1"),
      signal: new AbortController().signal,
      covers: () => true,
      runs: () => true,
      given: { data: "newer", sent: 10 },
    })!
    await group.join(NONE)
    const reads = group.onto({ page: { post: "one" } })
    expect(reads).toEqual({ page: { post: "newer" } })
    engine.show([group], reads, "1", 1000)
    expect(engine.valueFor(key)).toEqual({ sent: 10, data: "newer" })
    await show("2", "two")
    await show("1", undefined, false)
    expect(engine.valueFor(key)).toEqual({ sent: 10, data: "newer" })
    expect(calls).toHaveLength(2)
  })
})

describe("a lazy read", () => {
  const PENDING = Symbol("pending")
  const now = (value: unknown) => Promise.race([value, Bun.sleep(5).then(() => PENDING)])
  type Shown = { reads: { page: { late: Promise<unknown> } }; status?: number; type: string }

  function lazySetup() {
    const made = setup()
    const { engine, get, request, route } = made
    const late = { late: read(get, { id: param("id") }, { lazy: true }) } as unknown as Reads
    const record = { h: "get", i: { id: { "~p": "id" } } }
    const pageAt = (level: string) => route(level, late, { late: { ...record, lazy: true } })
    const page = pageAt("page")
    const holding = route("holding")
    const open = (id: string, more: Partial<ReadsRequest> = {}) => engine.open(request(id, { chain: [page], ...more }))!
    /** Opens the page for `id` and shows it, as a navigation of its own does; `instance` names a page that stays in memory. */
    const show = async (id: string, key: string, more: Partial<ReadsRequest> = {}, instance?: string) => {
      const navigation = new AbortController()
      const group = open(id, { reuse: made.reuse, signal: navigation.signal, ...more })
      const result = (await group.join(NONE)) as unknown as Shown
      engine.show([group], result.reads, key, 1000, instance === undefined ? undefined : new Map([["page", instance]]))
      return { group, navigation, late: result.reads.page.late }
    }
    /** The lazy read of the page on screen, on its way again. */
    const refreshed = () =>
      engine.refresh({
        chain: [page],
        shown: new URL("http://localhost/1"),
        signal: new AbortController().signal,
        covers: () => true,
        lazy: { level: "page", name: "late", key: "" },
        runs: () => true,
      })!
    /** Shows page 1 as the document brought it, with its lazy value on its way; `settle` is the document's answer. */
    const document = () => {
      const pending: DeferredRead = new Map()
      const late = parse(JSON.stringify(["$Q", 0]), undefined, undefined, pending) as Promise<unknown>
      const reads = { page: { late } }
      const { layouts, place } = request("1")
      const given = { sent: 0, file: false, old: false, asked: decided() }
      engine.show([engine.served({ chain: [page], layouts, place }, reads, given)], reads, "a", 1000)
      return { late, settle: (value: unknown) => pending.get(0)!({ status: "fulfilled", value } satisfies Settled) }
    }
    return { ...made, page, pageAt, holding, open, show, refreshed, document }
  }

  test("does not hold the page, which shows its promise; the value is kept for the next page and for the way back", async () => {
    const { calls, called, reuse, show } = lazySetup()
    const { late } = await show("1", "a")
    expect(await now(late)).toBe(PENDING)
    expect(settledOf(late)).toBeUndefined()
    ;(await called(1)).answer("one")
    expect(await late).toBe("one")
    expect(settledOf(late)).toEqual({ status: "fulfilled", value: "one" })
    expect((await show("1", "b")).late).toBe(late)
    await show("2", "c")
    const back = await show("1", "a", { reuse: { ...reuse, historyKey: "a" } })
    expect(settledOf(back.late)).toEqual({ status: "fulfilled", value: "one" })
    expect(calls).toHaveLength(2)
  })

  test("shares its run with a read of the same key that holds its page, and its value too", async () => {
    const { engine, calls, called, open, show, holding, reuse } = lazySetup()
    const { late } = await show("1", "a")
    const next = open("1", { chain: [holding], reuse })
    const joined = next.join(NONE)
    expect(await now(joined)).toBe(PENDING)
    ;(await called(1)).answer("one")
    const result = (await joined) as unknown as { reads: object }
    expect(result.reads).toEqual({ holding: { post: "one" } })
    expect(await late).toBe("one")
    engine.show([next], result.reads, "b", 1000)
    expect(settledOf((await show("1", "c")).late)).toEqual({ status: "fulfilled", value: "one" })
    expect(calls).toHaveLength(1)
  })

  test("ends with the page that shows it, not with the navigation that opened it; its promise stays pending", async () => {
    const { engine, calls, called, show } = lazySetup()
    const { late, navigation } = await show("1", "a")
    const { signal } = await called(1)
    navigation.abort()
    expect(signal.aborted).toBe(false)
    engine.show([], {}, "b", 1000)
    expect(signal.aborted).toBe(true)
    calls[0]!.answer("one")
    expect(await now(late)).toBe(PENDING)
    await show("1", "a")
    await called(2)
  })

  test("ends with a navigation that is left before it shows", async () => {
    const { called, open } = lazySetup()
    const left = new AbortController()
    await open("1", { signal: left.signal }).join(NONE)
    const { signal } = await called(1)
    left.abort()
    expect(signal.aborted).toBe(true)
  })

  test("that the next page has too stays on its way under one promise, unless code that may change who asks ran", async () => {
    const { calls, called, show } = lazySetup()
    const first = await show("1", "a")
    const { signal } = await called(1)
    first.navigation.abort()
    const second = await show("1", "b")
    expect(second.late).toBe(first.late)
    expect(signal.aborted).toBe(false)
    expect(calls).toHaveLength(1)
    second.navigation.abort()
    deciding(() => {})
    const third = await show("1", "c")
    expect(third.late).not.toBe(first.late)
    expect(signal.aborted).toBe(true)
    ;(await called(2)).answer("new")
    expect(await third.late).toBe("new")
    expect(await first.late).toBe("new")
  })

  test("replaced by that of another param gives what the page shows last, and never its own answer", async () => {
    const { calls, called, show } = lazySetup()
    const shown: Array<{ late: Promise<unknown> }> = []
    for (const id of ["1", "2", "3"]) {
      shown.push(await show(id, `key ${id}`))
      await called(shown.length)
    }
    expect(calls.map(({ signal }) => signal.aborted)).toEqual([true, true, false])
    calls[0]!.answer("one")
    calls[1]!.answer("two")
    expect(await Promise.all(shown.map(({ late }) => now(late)))).toEqual([PENDING, PENDING, PENDING])
    calls[2]!.answer("three")
    expect(await Promise.all(shown.map(({ late }) => late))).toEqual(["three", "three", "three"])
    expect(shown.map(({ late }) => settledOf(late))).toEqual(shown.map(() => ({ status: "fulfilled", value: "three" })))
  })

  test.each([
    ["value", "two"],
    ["refusal", undefined],
  ])("replaced by the %s of a refresh that ended first gives that", async (_, value) => {
    const { engine, called, show, refreshed } = lazySetup()
    const { late } = await show("1", "a")
    const first = await called(1)
    const again = refreshed()
    const second = await called(2)
    if (value) second.answer(value)
    else second.fail(createError({ status: 403 }))
    await again.join(NONE)
    engine.show([again], again.onto({ page: { late } }), "a", 1000)
    if (value) expect(await late).toBe(value)
    else await expect(late).rejects.toMatchObject({ status: 403 })
    expect(first.signal.aborted).toBe(true)
  })

  test("that the next page took and a refresh replaced in the meantime shows the newer value there", async () => {
    const { engine, calls, called, open, show, refreshed, reuse } = lazySetup()
    const { late } = await show("1", "a")
    await called(1)
    const next = open("1", { reuse })
    const { reads } = (await next.join(NONE)) as unknown as Shown
    expect(reads.page.late).toBe(late)
    const again = refreshed()
    ;(await called(2)).answer("two")
    await again.join(NONE)
    engine.show([again], again.onto(reads), "a", 1000)
    engine.show([next], reads, "b", 1000)
    expect(await late).toBe("two")
    expect(settledOf((await show("1", "c")).late)).toEqual({ status: "fulfilled", value: "two" })
    expect(calls).toHaveLength(2)
  })

  test("that a slot on its way took from the page gives its own answer, not that of the param the page has now", async () => {
    const { engine, calls, called, open, pageAt, show, reuse } = lazySetup()
    const first = await show("1", "a")
    const one = await called(1)
    first.navigation.abort()
    const next = open("2", { reuse })
    const slot = open("1", { chain: [pageAt("side")], reuse })
    const { reads } = (await next.join(NONE)) as unknown as Shown
    const beside = (await slot.join(NONE)) as unknown as { reads: { side: { late: Promise<unknown> } } }
    expect(beside.reads.side.late).toBe(first.late)
    engine.show([next], reads, "b", 1000)
    ;(await called(2)).answer("two")
    expect(await reads.page.late).toBe("two")
    expect(one.signal.aborted).toBe(false)
    expect(await now(first.late)).toBe(PENDING)
    engine.show([slot], { ...reads, ...beside.reads }, "b", 1000)
    one.answer("one")
    expect(await first.late).toBe("one")
    expect(calls).toHaveLength(2)
  })

  test.each([
    ["one other param gives its value", "2", "two"],
    ["two others gives its own answer, as neither is right for both", "3", "one"],
  ])("shown in two places that change to %s", async (_, right, value) => {
    const { engine, called, open, pageAt, show, reuse } = lazySetup()
    const both = async (ids: [string, string], key: string) => {
      const groups = [open(ids[0], { reuse }), open(ids[1], { chain: [pageAt("side")], reuse })]
      const answers = (await Promise.all(groups.map((group) => group.join(NONE)))) as unknown as Shown[]
      const reads = Object.assign({}, ...answers.map((answer) => answer.reads)) as Record<string, { late: unknown }>
      engine.show(groups, reads, key, 1000)
      return reads
    }
    const { late } = await show("1", "a")
    const one = await called(1)
    expect(await both(["1", "1"], "b")).toEqual({ page: { late }, side: { late } })
    await both(["2", right], "c")
    ;(await called(2)).answer("two")
    one.answer("one")
    expect(await late).toBe(value)
  })

  test.each(["at once", "after another page"])(
    "of a page that stays in memory waits for that page, and never gives what %s shows for other params",
    async (when) => {
      const { engine, called, show } = lazySetup()
      const { late } = await show("1", "a", {}, "page 1")
      const one = await called(1)
      if (when === "after another page") engine.show([], {}, "b", 1000)
      const { late: other } = await show("2", "c", {}, "page 2")
      expect(one.signal.aborted).toBe(true)
      one.answer("one")
      ;(await called(2)).answer("two")
      expect(await other).toBe("two")
      expect(await now(late)).toBe(PENDING)
      const back = await show("1", "d", {}, "page 1")
      expect(back.late).not.toBe(late)
      ;(await called(3)).answer("one again")
      expect(await late).toBe("one again")
      expect(settledOf(late)).toEqual({ status: "fulfilled", value: "one again" })
    },
  )

  test("of a page that stays in memory gives what that page asks for when it is back, also with another query", async () => {
    const { engine, called, show } = lazySetup()
    const { late } = await show("1", "a", {}, "page")
    await called(1)
    engine.show([], {}, "b", 1000)
    await show("2", "c", {}, "page")
    ;(await called(2)).answer("two")
    expect(await late).toBe("two")
  })

  test("of a page that does not stay in memory is no value of the next visit", async () => {
    const { engine, called, show } = lazySetup()
    const { late } = await show("1", "a")
    await called(1)
    engine.show([], {}, "b", 1000)
    const back = await show("1", "c")
    ;(await called(2)).answer("again")
    expect(await back.late).toBe("again")
    expect(await now(late)).toBe(PENDING)
  })

  test("whose value comes after code that may change who asks is shown and not kept", async () => {
    const { called, show } = lazySetup()
    const { late } = await show("1", "a")
    const first = await called(1)
    deciding(() => {})
    first.answer("one")
    expect(await late).toBe("one")
    const { group } = await show("1", "b")
    await called(2)
    expect(group.wanted[0]!.held!.later!.run!.fresh).toBe(true)
  })

  test("sent before a drop is asked again under the same promise, which never gives the value of before", async () => {
    const { engine, calls, called, get, show } = lazySetup()
    const { late } = await show("1", "a")
    const first = await called(1)
    engine.drop()
    first.answer("before")
    const second = await called(2)
    expect(await now(late)).toBe(PENDING)
    engine.dropNamed([get], undefined)
    second.fail(createError({ status: 401 }))
    ;(await called(3)).answer("after")
    expect(await late).toBe("after")
    expect((await show("1", "b")).late).toBe(late)
    expect(calls).toHaveLength(3)
  })

  test("dropped each time it is asked shows its last value, which is not kept and is read once more after its page shows", async () => {
    const { engine, calls, called, show } = lazySetup()
    const { group, late } = await show("1", "a")
    const again = renewals(group)
    expect(again).toEqual([])
    for (let count = 1; count <= 6; count++) {
      const call = await called(count)
      engine.drop()
      call.answer(`value ${count}`)
    }
    expect(await late).toBe("value 6")
    ;(await called(7)).answer("value 7")
    expect(again).toHaveLength(1)
    await again[0]!.join(NONE)
    const { page } = again[0]!.onto({ page: { late } }) as unknown as Shown["reads"]
    expect(settledOf(page.late)).toEqual({ status: "fulfilled", value: "value 7" })
    expect(calls).toHaveLength(7)
  })

  test("that ended before a drop and before its page shows is asked again", async () => {
    const { engine, called, open } = lazySetup()
    const group = open("1")
    const { reads } = (await group.join(NONE)) as unknown as Shown
    ;(await called(1)).answer("before")
    await reads.page.late
    engine.drop()
    expect(group.outdated()).toBe(true)
    const again = (await group.join(NONE)) as unknown as Shown
    expect(again.reads.page.late).not.toBe(reads.page.late)
    ;(await called(2)).answer("after")
    expect(await again.reads.page.late).toBe("after")
  })

  test.each([
    [createError({ status: 404 }), { status: 404 }],
    [createError({ status: 503 }), { status: 503 }],
    [hrefRedirect("/posts/2"), { status: 500 }],
  ])(
    "that fails with %s rejects its promise and is no answer of the page; the next page asks again",
    async (error, reason) => {
      const { called, show } = lazySetup()
      const { group, late } = await show("1", "a")
      const call = await called(1)
      call.fail(error)
      await expect(late).rejects.toMatchObject(reason)
      expect(settledOf(late)).toMatchObject({ status: "rejected", reason })
      expect(await group.join(NONE)).toMatchObject({ type: "data" })
      await show("1", "b")
      await called(2)
    },
  )

  test("gives the page no status, and a read that holds a page has it", async () => {
    const { engine, called, open, show, holding, reuse } = lazySetup()
    const { group, late } = await show("1", "a")
    const call = await called(1)
    statusNote(call.signal)!(202)
    call.answer("accepted")
    await late
    expect(await group.join(NONE)).not.toHaveProperty("status")
    expect(engine.gaveStatus(() => true)).toBe(false)
    expect(engine.statusWith(undefined, () => true, 200)).toBe(200)
    expect(await open("1", { chain: [holding], reuse }).join(NONE)).toMatchObject({ status: 202 })
  })

  test("of a layout whose param the page does not have rejects, and nothing is called", async () => {
    const { engine, calls, request, get } = lazySetup()
    const reads = { late: read(get, { id: param("id") }, { lazy: true }) } as unknown as Reads
    const records = { late: { h: "get", i: { id: { "~p": "id" } }, lazy: true as const } }
    const team: LayoutLoader = Object.assign(async () => ({ default: "layout", reads }), { reads: records })
    const place = { params: {}, search: {}, path: "/about" }
    const group = engine.open(request("1", { chain: [], layout: "team", layouts: { team }, place }))!
    const result = (await group.join(NONE)) as unknown as { reads: Record<string, { late: Promise<unknown> }> }
    await expect(result.reads["layout:team"]!.late).rejects.toMatchObject({ code: "HAMUR_E3084" })
    engine.show([group], result.reads, "a", 1000)
    const signal = new AbortController().signal
    expect(
      engine.refresh({
        chain: [],
        shown: new URL("http://localhost/1"),
        signal,
        covers: () => true,
        lazy: { level: "layout:team", name: "late", key: "" },
        runs: () => true,
      }),
    ).toBeUndefined()
    expect(calls).toHaveLength(0)
  })

  test("an old value shows at once and is renewed apart from the reads that hold a page", async () => {
    const { engine, calls, called, open, page, holding, reuse, at } = lazySetup()
    const chain = [holding, page]
    const first = open("1", { chain, reuse })
    ;(await called(1)).answer("one")
    engine.show([first], ((await first.join(NONE)) as unknown as Shown).reads, "a", 1000)
    engine.show([], {}, "b", 1000)
    at(500)
    const old = open("1", { chain, reuse: { ...reuse, background: true } })
    const shown = (await old.join(NONE)) as unknown as Shown
    expect(settledOf(shown.reads.page.late)).toEqual({ status: "fulfilled", value: "one" })
    engine.show([old], shown.reads, "c", 1000)
    const [held, lazy] = renewals(old) as [PageReads, PageReads]
    expect(held.wanted.map(({ name }) => name)).toEqual(["post"])
    expect(lazy.wanted.map(({ name }) => name)).toEqual(["late"])
    const joined = lazy.join(NONE)
    expect(await now(joined)).toBe(PENDING)
    ;(await called(2)).answer("two")
    await joined
    const after = lazy.onto(shown.reads) as unknown as Shown["reads"]
    expect(settledOf(after.page.late)).toEqual({ status: "fulfilled", value: "two" })
    expect(calls).toHaveLength(2)
  })

  test.each([
    [503, "one"],
    [403, undefined],
  ])("a refresh that fails with %d leaves %p on screen", async (status, value) => {
    const { called, show, refreshed } = lazySetup()
    const { late } = await show("1", "a")
    ;(await called(1)).answer("one")
    await late
    const again = refreshed()
    ;(await called(2)).fail(createError({ status }))
    expect(await again.join(NONE)).toMatchObject({ type: "data" })
    const { page: values } = again.onto({ page: { late } }) as unknown as Shown["reads"]
    if (value) {
      expect(await values.late).toBe(value)
      expect(again.failed()).toHaveLength(1)
    } else await expect(values.late).rejects.toMatchObject({ status })
  })

  test("a prefetch sends it and waits for nothing; the page takes it, and asks again for one that failed", async () => {
    const { calls, called, open, show, reuse } = lazySetup()
    const link = new AbortController()
    const ahead = open("1", { ahead: true, signal: link.signal, reuse })
    expect(await ahead.join(NONE)).toMatchObject({ type: "data", reads: {} })
    const early: EarlyRuns = new Map(ahead.wanted.map(({ key, run }) => [key, run!]))
    const { late } = await show("1", "a", { early })
    link.abort()
    const first = await called(1)
    expect(first.signal.aborted).toBe(false)
    first.fail(createError({ status: 503 }))
    ;(await called(2)).answer("one")
    expect(await late).toBe("one")
    expect(calls).toHaveLength(2)
  })

  test("the document's promise is kept while it is on its way and stored with its value", async () => {
    const { calls, document, reuse, open, show } = lazySetup()
    const { late, settle } = document()
    expect((await show("1", "a")).late).toBe(late)
    settle("one")
    expect(await late).toBe("one")
    await show("2", "b")
    const back = (await open("1", { reuse: { ...reuse, historyKey: "a" } }).join(NONE)) as unknown as Shown
    expect(await back.reads.page.late).toBe("one")
    expect(calls).toHaveLength(1)
  })

  test("the document's promise the next page has is asked again when the data is dropped before that shows", async () => {
    const { engine, called, document, open, page, holding, reuse } = lazySetup()
    const { late, settle } = document()
    const next = open("1", { chain: [page, holding], reuse })
    const joined = next.join(NONE)
    const before = await called(1)
    engine.drop()
    before.answer("before")
    ;(await called(2)).answer("after")
    const { reads } = (await joined) as unknown as Shown
    expect(reads).toMatchObject({ holding: { post: "after" } })
    expect(reads.page.late).toBe(late)
    engine.show([next], reads, "b", 1000)
    settle("before")
    const again = await called(3)
    expect(await now(late)).toBe(PENDING)
    again.answer("after too")
    expect(await late).toBe("after too")
  })

  test("the document's value that comes while code that may change who asks runs is shown and not kept", async () => {
    const { called, document, show } = lazySetup()
    const { late, settle } = document()
    const gate = Promise.withResolvers<void>()
    const ran = deciding(() => gate.promise)
    settle("one")
    expect(await late).toBe("one")
    gate.resolve()
    await ran
    expect((await show("1", "b")).late).not.toBe(late)
    await called(1)
  })

  test("the document's promise another param replaced gives the new value, not the document's", async () => {
    const { called, document, show } = lazySetup()
    const { late, settle } = document()
    const { late: newer } = await show("2", "b")
    expect(newer).not.toBe(late)
    const second = await called(1)
    settle("one")
    expect(await now(late)).toBe(PENDING)
    second.answer("two")
    expect(await late).toBe("two")
  })

  test("a payload file's settled promise is the page's, a rejected one too", async () => {
    const { calls, open } = lazySetup()
    const [given, refused] = [Promise.resolve("built"), Promise.reject(new Error("not built"))]
    markSettled(given, { status: "fulfilled", value: "built" })
    refused.catch(() => {})
    markSettled(refused, { status: "rejected", reason: new Error("not built") })
    for (const late of [given, refused]) {
      const file = { ...NONE, reads: { page: { late } } }
      const result = (await open("1", { file }).join(file)) as unknown as Shown
      expect(result.reads.page.late).toBe(late)
    }
    await expect(refused).rejects.toThrow("not built")
    expect(calls).toHaveLength(0)
  })
})

describe("the devtools' reads of the page on screen", () => {
  const DEV_NAMES = ["timeDevRead", "devReadTime", "setDevReads", "setDevStaleTime", "staleTimeNow"]
  const read1 = { level: "page", name: "post", input: { id: "1" } }

  test("each has its input, the time of its request and whether a visit takes its value", async () => {
    const { engine, called, request, at } = setup()
    setDevStaleTime(() => 100)
    const group = engine.open(request("1"))!
    ;(await called(1)).answer("one")
    const { reads } = (await group.join(NONE)) as { reads: unknown }
    engine.show([group], reads, "a", 1000)
    expect(devReads()).toEqual([{ ...read1, cache: "fresh", ms: expect.any(Number) }])
    at(101)
    expect(devReads()).toMatchObject([{ ...read1, cache: "stale" }])
    at(0)
    engine.drop()
    expect(devReads()).toMatchObject([{ ...read1, cache: "stale" }])
  })

  test("a value of the document has no time, and one of a payload file is the build's", () => {
    const { engine, request, route } = setup()
    setDevStaleTime(() => 100)
    const { layouts, place } = request("1")
    const show = (file: boolean) => {
      const given = { sent: 0, file, old: false, asked: decided() }
      const reads = { page: { post: "one" } }
      engine.show([engine.served({ chain: [route("page")], layouts, place }, reads, given)], reads, "a", 1000)
      return devReads()
    }
    expect(show(false)).toEqual([{ ...read1, cache: "fresh" }])
    expect(show(true)).toEqual([{ ...read1, cache: "build" }])
  })

  test("a production client has none of it, in the reads and in the navigator that sets their staleTime", async () => {
    const source = async (dev: string) => {
      const result = await Bun.build({
        entrypoints: ["navigator/index.ts", "navigator/reads.ts"].map((file) => join(import.meta.dir, file)),
        target: "browser",
        splitting: true,
        define: { "import.meta.dev": dev },
      })
      expect(result.success).toBe(true)
      return (await Promise.all(result.outputs.map((output) => output.text()))).join("\n")
    }
    const dev = await source("true")
    for (const name of DEV_NAMES) expect(dev).toContain(name)
    const production = await source("false")
    expect(production).toContain("createPageReads")
    expect(production).toContain("createPayload")
    expect(DEV_NAMES.filter((name) => production.includes(name))).toEqual([])
  })
})

describe("a read that runs long", () => {
  const warnings: string[] = []
  const watch = () => setDevWarnings({ slow: createSlowWatch(20, (message) => warnings.push(message)) })
  afterEach(() => {
    setDevWarnings(undefined)
    warnings.length = 0
  })

  test("warns once per run, with the read that started it and the path of its page, also in a refresh", async () => {
    watch()
    const { engine, called, request, route } = setup()
    const chain = [route("page")]
    const group = engine.open(request("1", { chain, layout: "team" }))!
    const first = await called(1)
    await Bun.sleep(60)
    first.answer("one")
    const { reads } = (await group.join(NONE)) as { reads: unknown }
    expect(warnings).toEqual(["read post of layout:team is still running after 0.02 s (/1)"])

    engine.show([group], reads, "a", 1000)
    const { shown, signal } = request("1")
    engine.refresh({ chain, shown, signal, covers: () => true, runs: () => true })
    const second = await called(2)
    await Bun.sleep(60)
    second.answer("two")
    expect(warnings).toEqual(Array(2).fill("read post of layout:team is still running after 0.02 s (/1)"))
  })

  test("so do a lazy read and a function of app/", async () => {
    watch()
    const { engine, called, request, route, get } = setup()
    const answer = Promise.withResolvers<unknown>()
    const reads = { stock: read(() => answer.promise), late: read(get, { id: param("id") }, { lazy: true }) }
    const records: Record<string, ReadRecord> = {
      stock: { code: true },
      late: { h: "get", i: { id: { "~p": "id" } }, lazy: true },
    }
    const chain = [route("page", reads as unknown as Reads, records)]
    const group = engine.open(request("1", { chain }))!
    const late = await called(1)
    await Bun.sleep(60)
    answer.resolve("stock")
    late.answer("late")
    await group.join(NONE)
    expect(warnings.toSorted()).toEqual([
      "read late of page is still running after 0.02 s (/1)",
      "read stock of page is still running after 0.02 s (/1)",
    ])
  })

  test("one that ends in time warns nothing, nor does any without the watch", async () => {
    watch()
    const { engine, called, request } = setup()
    engine.open(request("1"))
    ;(await called(1)).answer("one")
    await Bun.sleep(60)
    setDevWarnings(undefined)
    engine.open(request("2"))
    const second = await called(2)
    await Bun.sleep(60)
    second.answer("two")
    expect(warnings).toEqual([])
  })
})

test("after a drop only recent server answers can use the browser cache again", async () => {
  const { engine, called, request } = setup()
  engine.drop()
  let count = 0
  async function visit(id: number) {
    const group = engine.open(request(String(id)))!
    const call = await called(++count)
    statusNote(call.signal)!(200)
    call.answer(id)
    await group.join(NONE)
    return call.fresh
  }
  for (let id = 0; id <= 100; id++) await visit(id)
  expect(await visit(100)).toBe(false)
  expect(await visit(0)).toBe(true)
})
