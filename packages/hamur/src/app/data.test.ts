import { expect, test } from "bun:test"
import { createError } from "./error.ts"
import { stringify } from "../shared/serialize.ts"
import {
  createPartReader,
  EMPTY_PAYLOAD,
  fetchData,
  fetchPayload,
  fetchPayloadList,
  HELD_PARTS,
  hasLoaders,
  payloadFile,
  payloadURL,
  setBuildId,
  setPrerenderedData,
} from "./data.ts"

const jsonResponse = (value: unknown, init: ResponseInit = {}) =>
  new Response(stringify(value), { ...init, headers: { "content-type": "application/json" } })

const answer =
  (body: unknown, status = 200) =>
  async () =>
    jsonResponse(body, { status })

test("hasLoaders looks at every route of the chain", () => {
  expect(hasLoaders([{}, { hasLoader: true }])).toBe(true)
  expect(hasLoaders([{}, {}])).toBe(false)
})

test("fetchData reports a failing route and a failing response", async () => {
  const failed = await fetchData(
    "/d",
    undefined,
    answer({ data: { a: { ok: 1 }, b: { error: createError({ status: 404 }) } } }),
  )
  expect(failed.type).toBe("error")
  expect((failed as { error: { status: number } }).error.status).toBe(404)
  expect(failed).toMatchObject({ route: "b", data: { a: { ok: 1 } } })
  const missing = await fetchData("/d", undefined, answer({ error: createError({ status: 404 }) }, 404))
  expect(missing.type).toBe("error")
  const unparsable = await fetchData(
    "/d",
    undefined,
    async () => new Response("<html>", { status: 502, headers: { "content-type": "application/json" } }),
  )
  expect(unparsable.type).toBe("error")
})

test("an answer that is not JSON is a full load of the target, whatever its status", async () => {
  const html = (status: number) => async () =>
    new Response("<!DOCTYPE html><h1>Not found</h1>", {
      status,
      headers: { "content-type": "text/html; charset=utf-8" },
    })
  expect(await fetchData("/d", undefined, html(404))).toEqual({ type: "reload" })
  expect(await fetchData("/d", undefined, html(200))).toEqual({ type: "reload" })
  const vendor = async () =>
    new Response(stringify({ data: { a: { ok: 1 } } }), { headers: { "content-type": "application/vnd.api+json" } })
  expect(await fetchData("/d", undefined, vendor)).toMatchObject({ type: "data", data: { a: { ok: 1 } } })
})

test("a 401 with a challenge the browser prompts for is a full load of the target, so the login dialog shows", async () => {
  const challenge = (header: string | undefined) => async () =>
    new Response(stringify({ status: 401, message: "Unauthorized" }), {
      status: 401,
      headers: { "content-type": "application/json", ...(header ? { "www-authenticate": header } : {}) },
    })
  for (const header of [
    'Basic realm="docs"',
    'Basic realm="docs", charset="UTF-8"',
    "basic",
    'Bearer realm="a", Basic realm="b"',
    'Digest realm="docs", nonce="n"',
    "Negotiate",
    "NTLM",
  ]) {
    expect([header, await fetchData("/d", undefined, challenge(header))]).toEqual([header, { type: "reload" }])
  }
  expect((await fetchData("/d", undefined, challenge(undefined))).type).toBe("error")
  expect((await fetchData("/d", undefined, challenge('Bearer realm="api"'))).type).toBe("error")
  expect((await fetchData("/d", undefined, challenge('Bearer realm="Basic"'))).type).toBe("error")
  const forbidden = async () =>
    new Response(stringify({ status: 403 }), {
      status: 403,
      headers: { "content-type": "application/json", "www-authenticate": "Basic" },
    })
  expect((await fetchData("/d", undefined, forbidden)).type).toBe("error")
})

test("a loader returning an object with an error field that is not an Error is data", async () => {
  expect(await fetchData("/d", undefined, answer({ data: { a: { error: "none" } } }))).toMatchObject({
    type: "data",
    data: { a: { error: "none" } },
  })
})

test("an aborted signal rejects fetchData", async () => {
  const controller = new AbortController()
  const pending = fetchData(
    "/d",
    controller.signal,
    (_input, init) =>
      new Promise((_resolve, reject) => {
        init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason))
      }),
  )
  controller.abort()
  await expect(pending).rejects.toThrow()
})

test("payloadFile names the payload file next to each page's index.html", () => {
  expect(payloadFile("/")).toBe("_payload.json")
  expect(payloadFile("/blog/a")).toBe("blog/a/_payload.json")
  expect(payloadFile("/blog/a/")).toBe("blog/a/_payload.json")
})

test("payloadFile names the file of a payload key's query below _search, and payloadURL adds the build id", () => {
  expect(payloadFile("/docs/dialog")).toBe("docs/dialog/_payload.json")
  expect(payloadFile("/docs/dialog", "")).toBe("docs/dialog/_payload.json")
  expect(payloadFile("/docs/dialog", "framework=vue")).toBe("docs/dialog/_search/framework~3Dvue/_payload.json")
  expect(payloadFile("/docs/dialog/", "a=1&b=2")).toBe("docs/dialog/_search/a~3D1~26b~3D2/_payload.json")
  expect(payloadFile("/", "lang=en")).toBe("_search/lang~3Den/_payload.json")
  setBuildId("b1")
  try {
    expect(payloadURL("/app", "/docs/dialog", "framework=vue")).toBe(
      "/app/docs/dialog/_search/framework~3Dvue/_payload.json?_b=b1",
    )
    expect(payloadURL("/", "/docs/dialog")).toBe("/docs/dialog/_payload.json?_b=b1")
  } finally {
    setBuildId(undefined)
  }
})

test("a payload file is read as route data, $async and state; $deferred is not route data", async () => {
  const file = {
    route: "list",
    data: { list: { rows: [1] }, $async: { k: { data: 42 } }, $deferred: true },
    state: { s: "from-build" },
    buildId: "b",
  }
  setPrerenderedData(true)
  try {
    expect(await fetchData("/list/_payload.json?_b=b", undefined, answer(file))).toEqual({
      type: "data",
      data: { list: { rows: [1] } },
      async: { k: { data: 42 } },
      state: { s: "from-build" },
    })
    expect(await fetchData("/about/_payload.json", undefined, answer({ route: "about", data: {}, state: {} }))).toEqual(
      { type: "data", data: {}, async: {}, state: {} },
    )
    const reads = { list: { params: ["id"], search: true }, bad: { params: "id" } }
    const read = await fetchData(
      "/list/_payload.json",
      undefined,
      answer({ route: "list", data: { list: 1 }, urlReads: reads }),
    )
    expect(read.type === "data" && read.urlReads).toEqual({ list: { params: ["id"], search: true } })
    const html = async () =>
      new Response("<!DOCTYPE html><h1>Not found</h1>", {
        status: 404,
        headers: { "content-type": "text/html; charset=utf-8" },
      })
    expect(await fetchData("/nope/_payload.json", undefined, html)).toEqual({ type: "reload" })
  } finally {
    setPrerenderedData(false)
  }
})

test("fetchPayload returns the island keys a payload file names and drops a malformed field or entry", async () => {
  const file = (islandKeys: unknown) => answer({ route: "docs", data: { docs: 1 }, state: {}, islandKeys })
  expect(await fetchPayload("/docs/_payload.json", undefined, file(["islands/a", "islands/b"]))).toEqual({
    type: "data",
    data: { docs: 1 },
    async: {},
    state: {},
    islandKeys: ["islands/a", "islands/b"],
  })
  const mixed = await fetchPayload(
    "/docs/_payload.json",
    undefined,
    file(["islands/a", 3, null, "island-libraries/vue"]),
  )
  expect(mixed.type === "data" && mixed.islandKeys).toEqual(["islands/a", "island-libraries/vue"])
  for (const malformed of ["islands/a", { a: "islands/a" }, 3, [1, 2]]) {
    const read = await fetchPayload("/docs/_payload.json", undefined, file(malformed))
    expect(read.type).toBe("data")
    expect(read.type === "data" && "islandKeys" in read).toBe(false)
  }
})

test("a payload file of another build is a full load once the client knows its build id", async () => {
  const file = (buildId?: string) =>
    answer({ route: "about", data: { about: { v: 2 } }, state: {}, ...(buildId ? { buildId } : {}) })
  setPrerenderedData(true)
  setBuildId("old0000000000000")
  try {
    expect(await fetchData("/about/_payload.json?_b=old0000000000000", undefined, file("new0000000000000"))).toEqual({
      type: "reload",
    })
    expect(await fetchData("/about/_payload.json?_b=old0000000000000", undefined, file())).toEqual({ type: "reload" })
    expect(await fetchData("/about/_payload.json?_b=old0000000000000", undefined, file("old0000000000000"))).toEqual({
      type: "data",
      data: { about: { v: 2 } },
      async: {},
      state: {},
    })
  } finally {
    setPrerenderedData(false)
    setBuildId(undefined)
  }
})

test("two answers that name one part get the same object, fetched and parsed once", async () => {
  const part = stringify({ tree: [1, 2] })
  const sent: string[] = []
  const fetcher = async (url: string) => {
    sent.push(url)
    if (url === "/_hamur/payload/0123456789abcdef.json") return new Response(part)
    return jsonResponse({ route: "docs", data: {}, parts: { docs: "0123456789abcdef" }, state: {} })
  }
  const read = createPartReader("/_hamur/", fetcher)
  const native = JSON.parse
  let parsed = 0
  JSON.parse = ((text: string) => {
    if (text === part) parsed++
    return native(text)
  }) as typeof JSON.parse
  try {
    const [a, b] = await Promise.all(
      ["/a/_payload.json", "/b/_payload.json"].map((url) => fetchData(url, undefined, fetcher, undefined, read)),
    )
    const c = await fetchData("/c/_payload.json", undefined, fetcher, undefined, read)
    const docs = (result: typeof a) => (result!.type === "data" ? result.data.docs : undefined)
    expect(docs(a)).toEqual({ tree: [1, 2] })
    expect(docs(b)).toBe(docs(a))
    expect(docs(c)).toBe(docs(a))
    expect(parsed).toBe(1)
    expect(sent.filter((url) => url.startsWith("/_hamur/payload/"))).toHaveLength(1)
  } finally {
    JSON.parse = native
  }
})

test("a part reader sends the caller's priority, holds the last parts read, and drops a part it could not read", async () => {
  const sent: Array<{ url: string; priority?: RequestPriority }> = []
  const bodies: Record<string, () => Response> = {
    "/p/payload/missing.json": () => new Response("missing", { status: 404 }),
    "/p/payload/html.json": () => new Response("<!DOCTYPE html>"),
  }
  const read = createPartReader("/p/", async (url, init) => {
    sent.push({ url, ...(init?.priority ? { priority: init.priority } : {}) })
    return bodies[url]?.() ?? new Response(stringify({ url }))
  })
  const count = (url: string) => sent.filter((request) => request.url === url).length
  expect(await read("h0", "low")).toEqual({ url: "/p/payload/h0.json" })
  expect(sent).toEqual([{ url: "/p/payload/h0.json", priority: "low" }])
  for (let at = 1; at <= HELD_PARTS; at++) await read(`h${at}`)
  await read(`h${HELD_PARTS}`)
  expect(count(`/p/payload/h${HELD_PARTS}.json`)).toBe(1)
  await read("h0")
  expect(count("/p/payload/h0.json")).toBe(2)
  for (const hash of ["missing", "html"]) {
    await expect(read(hash)).rejects.toThrow()
    await expect(read(hash)).rejects.toThrow()
    expect(count(`/p/payload/${hash}.json`)).toBe(2)
  }
})

test("fetchPayloadList returns the paths and the empty keys of the tab's build, and both empty for any other answer", async () => {
  setBuildId("b1")
  try {
    const list = (body: unknown, init: ResponseInit = {}) =>
      fetchPayloadList("/_payloads.json?_b=b1", async () => Response.json(body, init))
    expect(await list({ buildId: "b1", paths: ["/a", 3], empty: ["/", "/b"] })).toEqual({
      paths: new Set(["/a"]),
      empty: new Set(["/", "/b"]),
    })
    expect(await list({ buildId: "b1", paths: ["/a"] })).toEqual({ paths: new Set(["/a"]), empty: new Set() })
    const none = { paths: new Set<string>(), empty: new Set<string>() }
    expect(await list({ buildId: "b2", paths: ["/a"], empty: ["/"] })).toEqual(none)
    expect(await list({ buildId: "b1", empty: ["/"] })).toEqual(none)
    expect(await list({ buildId: "b1", paths: [], empty: ["/"] }, { status: 404 })).toEqual(none)
    expect(await fetchPayloadList("/_payloads.json", async () => new Response("<html>"))).toEqual(none)
    expect(
      await fetchPayloadList("/_payloads.json", async () => {
        throw new TypeError("offline")
      }),
    ).toEqual(none)
  } finally {
    setBuildId(undefined)
  }
})

test("EMPTY_PAYLOAD is a frozen answer with no data, state or async entry", () => {
  expect(EMPTY_PAYLOAD).toEqual({ type: "data", data: {}, state: {}, async: {} })
  expect(Object.isFrozen(EMPTY_PAYLOAD)).toBe(true)
  expect(Object.isFrozen(EMPTY_PAYLOAD.data)).toBe(true)
})
