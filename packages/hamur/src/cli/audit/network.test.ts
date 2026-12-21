import { afterAll, beforeAll, expect, test } from "bun:test"
import { maxAgeOf, readLifetimes, type Lifetime } from "./network.ts"

let server: Bun.Server<undefined>
const methods: string[] = []

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const { pathname, searchParams } = new URL(request.url)
      methods.push(`${request.method} ${pathname}`)
      const hops = Number(searchParams.get("hops") ?? 0)
      if (hops > 0) return new Response(null, { status: 302, headers: { location: `${pathname}?hops=${hops - 1}` } })
      if (pathname === "/none") return new Response(null)
      if (pathname === "/expires")
        return new Response(null, { headers: { expires: new Date(Date.now() + 5_400_000).toUTCString() } })
      if (pathname === "/file") return new Response(null, { status: 302, headers: { location: "file:///etc/hosts" } })
      if (pathname === "/get-only" && request.method === "HEAD") return new Response(null, { status: 405 })
      if (pathname === "/get-only")
        return new Response("a", {
          status: request.headers.get("range") === "bytes=0-0" ? 206 : 200,
          headers: { "cache-control": "max-age=60" },
        })
      if (pathname === "/hang") await new Promise((resolve) => request.signal.addEventListener("abort", resolve))
      return new Response(null, { headers: { "cache-control": "max-age=300" } })
    },
  })
})
afterAll(() => server.stop(true))

async function lifetime(path: string, timeout?: number): Promise<Lifetime> {
  const url = new URL(path, server.url).href
  return (await readLifetimes([url], timeout)).get(url)!
}

test("max-age is the lifetime, s-maxage is not, and no-cache and no-store are none", () => {
  expect(maxAgeOf("public, max-age=300, s-maxage=9")).toBe(300)
  expect(maxAgeOf("s-maxage=9,Max-Age=5")).toBe(5)
  expect(maxAgeOf("max-age=300, no-cache")).toBe(0)
  expect(maxAgeOf("no-store")).toBe(0)
  expect(maxAgeOf("public, s-maxage=9")).toBeUndefined()
})

test("the lifetime is max-age, else expires after date, else 0", async () => {
  expect(await lifetime("/a")).toEqual({ seconds: 300 })
  expect(await lifetime("/none")).toEqual({ seconds: 0 })
  const expires = (await lifetime("/expires")) as { seconds: number }
  expect(expires.seconds).toBeGreaterThan(5_300)
  expect(expires.seconds).toBeLessThanOrEqual(5_401)
})

test("a server that refuses HEAD is asked for the first byte", async () => {
  methods.length = 0
  expect(await lifetime("/get-only")).toEqual({ seconds: 60 })
  expect(methods).toEqual(["HEAD /get-only", "GET /get-only"])
})

test("three redirects are followed, a fourth and one that leaves http are not", async () => {
  expect(await lifetime("/a?hops=3")).toEqual({ seconds: 300 })
  expect(await lifetime("/a?hops=4")).toEqual({ reason: "HTTP 302" })
  expect(await lifetime("/file")).toEqual({ reason: "HTTP 302" })
})

test("an answer that does not come and a closed port have a reason", async () => {
  expect(await lifetime("/hang", 100)).toEqual({ reason: "timed out after 0.1 s" })
  const closed = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response() })
  const url = closed.url.href
  await closed.stop(true)
  const { reason } = (await readLifetimes([url])).get(url) as { reason: string }
  expect(reason).not.toBe("")
  expect(reason).not.toStartWith("HTTP")
})
