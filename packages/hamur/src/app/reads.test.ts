import { expect, test } from "bun:test"
import type { ReadRecord } from "../shared/page-reads.ts"
import { createError } from "./error.ts"
import { param, read, searchParam, type Reads } from "./read.ts"
import { createPageReads, redirectHold, statusNote, type ReadsRequest } from "./reads.ts"
import { hrefRedirect } from "./redirect.ts"
import type { LayoutLoader, LazyRoute } from "./routes.ts"

interface Call {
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
      calls.push({ input, signal: (init as { signal: AbortSignal }).signal, answer: resolve, fail: reject })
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

const NONE = { type: "data", data: {} } as const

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
  expect(await other.join(NONE)).toEqual({ type: "data", data: {}, reads: { page: { post: "one" } } })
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
  expect(restored.renew(new AbortController().signal)).toBeUndefined()
  expect(calls).toHaveLength(2)

  const old = engine.open(request("1", { reuse: { ...reuse, background: true } }))!
  expect(await old.join(NONE)).toMatchObject({ reads: { page: { post: "post 1" } } })
  expect(calls).toHaveLength(2)
  const again = old.renew(new AbortController().signal)!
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
  const again = old.renew(new AbortController().signal)!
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
  const always = async (group: { join(load: typeof NONE): Promise<unknown> }, from: number) => {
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
  const again = group.renew(new AbortController().signal)!
  expect((await always(again, 7)).reads).toEqual({ page: { post: "value 12" } })
  expect(again.renew(new AbortController().signal)).toBeUndefined()
  expect(calls).toHaveLength(12)
  engine.open(request("1", { reuse: { ...reuse, historyKey: "a" } }))
  await called(13)
})

test("with a query the file's value of a read of the query is left out", async () => {
  const { engine, called, request, route, get, reuse } = setup()
  const list = { list: read(get, { page: searchParam("page") }) } as unknown as Reads
  const chain = [route("page", list, { list: { h: "get", i: { page: { "~s": "page" } } } })]
  const url = new URL("http://localhost/1?page=2")
  const file = { ...NONE, reads: { page: { list: "built" } } }
  engine.open(request("1", { reuse, file, chain, url, place: { params: {}, search: { page: "2" }, path: "/1" } }))
  expect((await called(1)).input).toEqual({ page: "2" })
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

test("the first level that fails wins, a level's load before its reads", async () => {
  const { engine, called, request, route } = setup()
  const failure = new Error("read")
  const chain = [route("above"), route("page")]
  const opened = async (count: number) => {
    const group = engine.open(request(String(count), { chain }))!
    ;(await called(count)).fail(failure)
    return group
  }
  const load = { type: "error", error: new Error("load"), data: {} } as const
  expect(await (await opened(1)).join({ ...load, route: "above" })).toMatchObject({ error: load.error })
  expect(await (await opened(2)).join({ ...load, route: "page" })).toMatchObject({ error: failure, route: "above" })
  expect(await (await opened(3)).join({ type: "redirect", to: "/x" })).toEqual({ type: "redirect", to: "/x" })
  const inner = { type: "redirect", to: "/x", route: "page" } as const
  expect(await (await opened(4)).join(inner)).toMatchObject({ type: "error", error: failure, route: "above" })
  const fine = engine.open(request("5", { chain }))!
  ;(await called(5)).answer("five")
  expect(await fine.join(inner)).toEqual(inner)
})

test("a layout whose reads name a param the page does not have fails with HAMUR_E3084 and calls nothing", async () => {
  const { engine, calls, request } = setup()
  const place = { params: {}, search: {}, path: "/about" }
  const group = engine.open(request("1", { chain: [], layout: "team", place }))!
  const answer = (await group.join(NONE)) as { type: string; error: { code: string }; route: string }
  expect([answer.type, answer.error.code, answer.route]).toEqual(["error", "HAMUR_E3084", "layout:team"])
  expect(calls).toHaveLength(0)
})

test("a level with a lazy read or a function of app/ runs nothing", () => {
  const { engine, request, route } = setup()
  for (const record of [{ h: "get", lazy: true }, { code: true }] as unknown as ReadRecord[])
    expect(engine.open(request("1", { chain: [route("page", {}, { post: record })] }))).toBeUndefined()
})
