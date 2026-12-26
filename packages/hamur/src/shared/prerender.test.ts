import { beforeEach, describe, expect, test } from "bun:test"
import { taint } from "../server/taint.ts"
import {
  addStaticRead,
  cacheTagsOf,
  carryMarks,
  collectCacheTags,
  collectStaticReads,
  createSharedData,
  entriesAsk,
  isMarkedNotFound,
  isMiddlewareRedirect,
  markEntries,
  markMiddlewareRedirect,
  markNotFound,
  markPrerender,
  markSharedData,
  sharedPrerenderRun,
  type SharedData,
} from "./prerender.ts"

test("a marked request is seen, an unmarked one is not", () => {
  expect(isMarkedNotFound(markNotFound(new Request("http://localhost/")))).toBe(true)
  expect(isMarkedNotFound(new Request("http://localhost/"))).toBe(false)
})

test("a marked middleware redirect is seen, an unmarked response is not", () => {
  const marked = markMiddlewareRedirect(new Response(null, { status: 302, headers: { location: "/login" } }))
  expect(isMiddlewareRedirect(marked)).toBe(true)
  expect(isMiddlewareRedirect(new Response(null, { status: 302, headers: { location: "/login" } }))).toBe(false)
})

test("a request marked with markEntries carries its ask, another request does not", () => {
  const marked = markEntries(new Request("http://localhost/"), { route: "blog-slug", parent: { shop: "x" } })
  expect(entriesAsk(marked)).toEqual({ route: "blog-slug", parent: { shop: "x" } })
  expect(entriesAsk(new Request("http://localhost/"))).toBeUndefined()
})

describe("sharedPrerenderRun", () => {
  const page = (data: SharedData | null = run1) => {
    const request = markPrerender(new Request("http://localhost/"))
    if (data) markSharedData(request, data)
    return { request, response: { status: 200, headers: new Headers() } }
  }
  let run1: SharedData
  beforeEach(() => {
    run1 = createSharedData()
  })

  const count = () => {
    let runs = 0
    return {
      runs: () => runs,
      run:
        <T>(make: () => T) =>
        async () => (runs++, await Bun.sleep(1), make()),
    }
  }

  test("pages asking for one key at once run it once; the first gets its value, the others each a copy", async () => {
    const calls = count()
    const original = { nav: ["a"], at: new Date(0) }
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        sharedPrerenderRun(
          page(),
          "fn:nav:x",
          calls.run(() => original),
        ),
      ),
    )
    expect(calls.runs()).toBe(1)
    expect(results[0]).toBe(original)
    expect(results[1]).not.toBe(original)
    expect(results[1]!.at).toEqual(new Date(0))
    results[1]!.nav.push("b")
    expect(results[2]!.nav).toEqual(["a"])
    await sharedPrerenderRun(
      page(),
      "fn:nav:x",
      calls.run(() => original),
    )
    expect(calls.runs()).toBe(1)
  })

  test("a rejected run is not kept, and a caller waiting on it runs its own call", async () => {
    let runs = 0
    const run = async () => {
      await Bun.sleep(1)
      if (++runs === 1) throw new Error("down")
      return "up"
    }
    const [first, second] = await Promise.allSettled([
      sharedPrerenderRun(page(), "k", run),
      sharedPrerenderRun(page(), "k", run),
    ])
    expect(first).toMatchObject({ status: "rejected" })
    expect(second).toEqual({ status: "fulfilled", value: "up" })
    expect(await sharedPrerenderRun(page(), "k", run)).toBe("up")
    expect(runs).toBe(3)
  })

  test("without a map, or for a request that is not a prerender request, or without a key, every call runs", async () => {
    const calls = count()
    await sharedPrerenderRun(
      page(null),
      "k",
      calls.run(() => 1),
    )
    await sharedPrerenderRun(
      page(null),
      "k",
      calls.run(() => 1),
    )
    const plain = {
      request: markSharedData(new Request("http://localhost/"), run1),
      response: { status: 200, headers: new Headers() },
    }
    await sharedPrerenderRun(
      plain,
      "k",
      calls.run(() => 1),
    )
    await sharedPrerenderRun(
      plain,
      "k",
      calls.run(() => 1),
    )
    await sharedPrerenderRun(
      page(),
      undefined,
      calls.run(() => 1),
    )
    await sharedPrerenderRun(
      page(),
      undefined,
      calls.run(() => 1),
    )
    expect(calls.runs()).toBe(6)
  })

  test("two runs do not share, one run's pages do", async () => {
    const calls = count()
    const other = createSharedData()
    await sharedPrerenderRun(
      page(run1),
      "$fetch:GET:/api/nav",
      calls.run(() => "first app"),
    )
    expect(
      await sharedPrerenderRun(
        page(other),
        "$fetch:GET:/api/nav",
        calls.run(() => "second app"),
      ),
    ).toBe("second app")
    expect(
      await sharedPrerenderRun(
        page(run1),
        "$fetch:GET:/api/nav",
        calls.run(() => "never"),
      ),
    ).toBe("first app")
    expect(calls.runs()).toBe(2)
  })

  test("a call that tainted a value is not kept, so every page runs the handler and the check sees it", async () => {
    const calls = count()
    const row = { apiKey: "secret" }
    const run = calls.run(() => (taint(row, "private"), row))
    expect(await sharedPrerenderRun(page(), "k", run)).toBe(row)
    expect(await sharedPrerenderRun(page(), "k", run)).toBe(row)
    expect(calls.runs()).toBe(2)
  })

  test("a call that changed the status, a header or a cookie of its event is not kept", async () => {
    type Event = ReturnType<typeof page>
    const changes: Array<(event: Event) => void> = [
      (event) => void (event.response.status = 201),
      (event) => event.response.headers.append("set-cookie", "a=b"),
      (event) => event.response.headers.set("x-seen", "1"),
    ]
    for (const change of changes) {
      run1.clear()
      let runs = 0
      const first = page()
      await sharedPrerenderRun(first, "k", async () => (runs++, change(first), 1))
      await sharedPrerenderRun(page(), "k", async () => (runs++, 1))
      await sharedPrerenderRun(page(), "k", async () => (runs++, 1))
      expect(runs).toBe(2)
    }
  })

  test("a guarded caller takes no value of an unguarded one; its own value serves every caller", async () => {
    const calls = count()
    const guard = () => {}
    const run = calls.run(() => "nav")
    await sharedPrerenderRun(page(), "k", run)
    expect(await sharedPrerenderRun(page(), "k", run, () => guard)).toBe("nav")
    expect(calls.runs()).toBe(2)
    await sharedPrerenderRun(page(), "k", run, () => guard)
    await sharedPrerenderRun(page(), "k", run)
    expect(calls.runs()).toBe(2)
    run1.clear()
    await sharedPrerenderRun(page(), "k", run, () => guard)
    await sharedPrerenderRun(page(), "k", run)
    expect(calls.runs()).toBe(3)
  })

  test("a guarded call that read the request, or outlived its guard, is not kept", async () => {
    const calls = count()
    const guard = () => {}
    const reading = page()
    collectStaticReads(reading.request)
    await sharedPrerenderRun(
      reading,
      "read",
      calls.run(() => addStaticRead(reading.request, "reads the cookie")),
      () => guard,
    )
    await sharedPrerenderRun(
      page(),
      "read",
      calls.run(() => true),
      () => guard,
    )
    expect(calls.runs()).toBe(2)
    let current: (() => void) | undefined = guard
    await sharedPrerenderRun(
      page(),
      "late",
      calls.run(() => void (current = undefined)),
      () => current,
    )
    await sharedPrerenderRun(
      page(),
      "late",
      calls.run(() => undefined),
      () => guard,
    )
    expect(calls.runs()).toBe(4)
  })

  test("a value that does not come back as it was (an Error, a function) is not kept", async () => {
    const calls = count()
    const failure = new RangeError("out")
    expect(
      await sharedPrerenderRun(
        page(),
        "e",
        calls.run(() => ({ failure })),
      ),
    ).toEqual({ failure })
    expect(
      await sharedPrerenderRun(
        page(),
        "e",
        calls.run(() => ({ failure })),
      ),
    ).toEqual({ failure })
    await sharedPrerenderRun(
      page(),
      "f",
      calls.run(() => ({ call() {} })),
    )
    await sharedPrerenderRun(
      page(),
      "f",
      calls.run(() => ({ call() {} })),
    )
    expect(calls.runs()).toBe(4)
  })
})

test("a rewrite collects the target's cache tags on the original ISR seed", () => {
  const request = markPrerender(new Request("http://localhost/sale"))
  const tags = collectCacheTags(request)
  const target = carryMarks(request, new Request("http://localhost/catalog"))
  cacheTagsOf(target)?.push("stock")
  expect(tags).toEqual(["stock"])
})
