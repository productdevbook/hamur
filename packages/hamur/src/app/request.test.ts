import { afterEach, beforeEach, expect, test } from "bun:test"
import { $fetch } from "./fetch.ts"
import type { AppContext } from "./app.ts"
import {
  setPublicOrigin,
  useRequestEvent,
  useRequestFetch,
  useRequestHeader,
  useRequestHeaders,
  useRequestURL,
} from "./request.ts"

const client = {} as AppContext
const globals = globalThis as { location?: unknown }

beforeEach(() => {
  globals.location = { href: "https://example.test/a/b?x=1#h" }
})

afterEach(() => {
  delete globals.location
})

test("on the client the event and header helpers are empty and the URL is location's", () => {
  expect(useRequestEvent(client)).toBeUndefined()
  expect(useRequestHeaders(client)).toEqual({})
  expect(useRequestHeaders(client, ["accept-language"])).toEqual({})
  expect(useRequestHeader(client, "accept-language")).toBeUndefined()
  const url = useRequestURL(client)
  expect(url).toBeInstanceOf(URL)
  expect(url.href).toBe("https://example.test/a/b?x=1#h")
  expect(url.host).toBe("example.test")
})

test("on the client a public origin replaces location's scheme, host and port; path, query and hash stay", () => {
  setPublicOrigin("https://example.com:8443")
  try {
    expect(useRequestURL(client).href).toBe("https://example.com:8443/a/b?x=1#h")
  } finally {
    setPublicOrigin(undefined)
  }
  expect(useRequestURL(client).href).toBe("https://example.test/a/b?x=1#h")
})

test("on the client useRequestFetch is $fetch", () => {
  expect(useRequestFetch(client)).toBe($fetch)
})

test("on the server the filter is lower-cased and a missing name is left out", () => {
  const event = {
    request: new Request("http://localhost/", { headers: { "Accept-Language": "tr", Cookie: "a=1" } }),
    url: new URL("http://localhost/"),
  }
  const app = { event } as unknown as AppContext
  expect(useRequestHeaders(app, ["ACCEPT-LANGUAGE", "x-none"])).toEqual({ "accept-language": "tr" })
  expect(useRequestHeaders(app)).toEqual({ "accept-language": "tr", cookie: "a=1" })
})
