import { diagnostic } from "../shared/diagnostic-link.ts"
import { afterEach, describe, expect, test } from "bun:test"
import { createEvent } from "./event.ts"
import { createFetch } from "./fetch.ts"
import { FetchError } from "../shared/fetch.ts"
import { getRequestId } from "./telemetry/request-id.ts"
import { setRuntimeEnv, setRuntimePreset } from "./runtime-env.ts"

afterEach(() => {
  setRuntimeEnv(undefined)
  setRuntimePreset(undefined)
})

function cloudflareEvent(env: Record<string, unknown>, url = "http://localhost/page") {
  return createEvent(new Request(url), { runtime: { name: "cloudflare", env } })
}

describe("createFetch({ binding })", () => {
  test("sends a / URL to env.API.fetch with method, headers and body, and parses the JSON answer", async () => {
    const seen: Array<{ url: string; method: string; type: string | null; custom: string | null; body: unknown }> = []
    const API = {
      async fetch(request: Request) {
        seen.push({
          url: request.url,
          method: request.method,
          type: request.headers.get("content-type"),
          custom: request.headers.get("x-key"),
          body: await request.json(),
        })
        return Response.json({ id: 7 }, { status: 201 })
      },
    }
    const api = createFetch({ binding: "API", event: cloudflareEvent({ API }) })
    const data = await api<{ id: number }>("/users", {
      method: "POST",
      body: { name: "Ada" },
      query: { v: 1 },
      headers: { "x-key": "k" },
    })
    expect(data).toEqual({ id: 7 })
    expect(seen).toEqual([
      {
        url: "http://localhost/users?v=1",
        method: "POST",
        type: "application/json",
        custom: "k",
        body: { name: "Ada" },
      },
    ])
  })

  test("the incoming cookie and authorization are not sent to the binding unless passed, the request id is", async () => {
    const seen: Array<Record<string, string | null>> = []
    const API = {
      async fetch(request: Request) {
        seen.push({
          cookie: request.headers.get("cookie"),
          authorization: request.headers.get("authorization"),
          id: request.headers.get("x-request-id"),
        })
        return Response.json({})
      },
    }
    const event = createEvent(
      new Request("http://localhost/page", {
        headers: { cookie: "sid=1", authorization: "Bearer t", "x-request-id": "r-1" },
      }),
      { runtime: { name: "cloudflare", env: { API } } },
    )
    const id = getRequestId(event)
    const api = createFetch({ binding: "API", event, cookies: { header: () => "sid=1", forward: () => {} } })
    await api("/a")
    await api("/b", { headers: { authorization: "Bearer own" } })
    expect(seen).toEqual([
      { cookie: null, authorization: null, id },
      { cookie: null, authorization: "Bearer own", id },
    ])
  })

  test("a non-2xx answer throws FetchError and an absolute URL goes to the network", async () => {
    const API = { fetch: async () => Response.json({ message: "no" }, { status: 404 }) }
    const api = createFetch({ binding: "API", event: cloudflareEvent({ API }) })
    const error = await api("/missing").catch((e: unknown) => e)
    expect(error).toBeInstanceOf(FetchError)
    expect((error as FetchError).status).toBe(404)
    expect((error as FetchError).data).toEqual({ message: "no" })

    const realFetch = globalThis.fetch
    const urls: string[] = []
    globalThis.fetch = (async (input: RequestInfo | URL) => (
      urls.push(String(input instanceof Request ? input.url : input)),
      Response.json({ ok: true })
    )) as typeof fetch
    try {
      await api("https://example.com/x")
    } finally {
      globalThis.fetch = realFetch
    }
    expect(urls).toEqual(["https://example.com/x"])
  })

  test("without an event the env comes from useRuntimeEnv", async () => {
    setRuntimePreset("cloudflare")
    setRuntimeEnv(() => ({ API: { fetch: async () => Response.json({ from: "env" }) } }))
    expect(await createFetch({ binding: "API" })("/x")).toEqual({ from: "env" })
  })

  test("on another preset binding throws", () => {
    const event = createEvent(new Request("http://localhost/"), { runtime: { name: "bun" } })
    expect(() => createFetch({ binding: "API", event })).toThrow(
      diagnostic("HAMUR_E2430", "createFetch binding needs the cloudflare preset"),
    )
    setRuntimePreset("node")
    expect(() => createFetch({ binding: "API" })).toThrow(
      diagnostic("HAMUR_E2430", "createFetch binding needs the cloudflare preset"),
    )
  })

  test("a binding missing from the env names itself", async () => {
    const api = createFetch({ binding: "API", event: cloudflareEvent({ OTHER: {} }) })
    await expect(api("/x")).rejects.toThrow(
      diagnostic(
        "HAMUR_E2431",
        'createFetch binding "API" is not in the env; declare it in services of the wrangler config',
      ),
    )
  })
})
