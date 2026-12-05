import { expect, test } from "bun:test"
import { createError } from "./error.ts"
import { stringify } from "../shared/serialize.ts"
import { fetchData, hasLoaders, payloadFile, setBuildId, setPrerenderedData } from "./data.ts"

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
