import { afterEach, expect, test } from "bun:test"
import { getReroute, rerouteInput, rerouteOutput, reroutePath, setReroute } from "./reroute.ts"

afterEach(() => setReroute(undefined))

const origin = "https://app.example"

test("reroutePath: nothing is undefined, a string is an app path, a same-origin URL becomes its path below baseURL with the query", () => {
  expect(reroutePath(undefined, origin, "/", "input")).toBeUndefined()
  expect(reroutePath("", origin, "/", "input")).toBeUndefined()
  expect(reroutePath("/about?x=1", origin, "/", "input")).toBe("/about?x=1")
  expect(reroutePath(new URL("/docs/about?x=1#h", origin), origin, "/docs/", "input")).toBe("/about?x=1")
  expect(reroutePath(`${origin}/a`, origin, "/", "input")).toBe("/a")
})

test("reroutePath: another origin throws, a URL outside baseURL throws too", () => {
  expect(() => reroutePath(new URL("https://other.example/x"), origin, "/", "input")).toThrow(
    "app/reroute.ts input returned https://other.example/x, which is not on this origin",
  )
  expect(() => reroutePath("https://other.example/x", origin, "/", "output")).toThrow(
    "app/reroute.ts output returned https://other.example/x, which is not on this origin",
  )
  expect(() => reroutePath(new URL("/x", origin), origin, "/docs/", "input")).toThrow(
    "which is outside app.baseURL /docs/",
  )
})

test("rerouteInput hands input the URL asked for and returns the path, sync or async; without a file it returns undefined", async () => {
  const seen: string[] = []
  expect(rerouteInput(new URL("/a", origin), "/")).toBeUndefined()
  setReroute({
    input(url) {
      seen.push(url.href)
      if (url.pathname === "/sync") return "/target"
      if (url.pathname === "/async") return Promise.resolve(new URL("/docs/late", origin))
    },
  })
  expect(getReroute()).toBeDefined()
  expect(rerouteInput(new URL("/sync?x=1", origin), "/")).toBe("/target")
  expect(await rerouteInput(new URL("/async", origin), "/docs/")).toBe("/late")
  expect(rerouteInput(new URL("/none", origin), "/")).toBeUndefined()
  expect(seen).toEqual([`${origin}/sync?x=1`, `${origin}/async`, `${origin}/none`])
})

test("rerouteOutput maps an app path under baseURL, keeps the hash, and leaves other targets and nothing alone", () => {
  setReroute({
    output(url) {
      const match = /^\/tenants\/[^/]+(\/.*)$/.exec(url.pathname)
      if (match) return match[1] + url.search
    },
  })
  expect(rerouteOutput("/tenants/acme/a?x=1#top", "/", origin)).toBe("/a?x=1#top")
  expect(rerouteOutput("/docs/tenants/acme/a", "/docs/", origin)).toBe("/docs/a")
  expect(rerouteOutput("/other", "/", origin)).toBe("/other")
  expect(rerouteOutput("/tenants/acme/a", "/docs/", origin)).toBe("/tenants/acme/a")
  expect(rerouteOutput("https://x.example/tenants/acme/a", "/", origin)).toBe("https://x.example/tenants/acme/a")
  expect(rerouteOutput("//host/tenants/acme/a", "/", origin)).toBe("//host/tenants/acme/a")
  expect(rerouteOutput("#", "/", origin)).toBe("#")
})

test("rerouteOutput: a result on another origin throws, a result that is not an app path throws", () => {
  setReroute({ output: (url) => (url.pathname === "/x" ? new URL("https://other.example/x") : "relative") })
  expect(() => rerouteOutput("/x", "/", origin)).toThrow(
    "app/reroute.ts output returned https://other.example/x, which is not on this origin",
  )
  expect(() => rerouteOutput("/y", "/", origin)).toThrow("rewrite target must be an app path")
})

test("reroutePath throws a coded error for a URL of another origin or outside baseURL", () => {
  expect(() => reroutePath(new URL("https://other.example/x"), origin, "/", "input")).toThrow(
    /^HAMUR_E2469 app\/reroute.ts input returned https:\/\/other.example\/x, which is not on this origin/,
  )
  expect(() => reroutePath(new URL("/x", origin), origin, "/docs/", "output")).toThrow(
    /^HAMUR_E2469 app\/reroute.ts output returned .*, which is outside app.baseURL \/docs\//,
  )
})

test("rerouteInput hands input a copy, so the URL asked for stays as it is", () => {
  setReroute({
    input(url) {
      url.pathname = "/written"
      return url.searchParams.has("back") ? url : undefined
    },
  })
  const asked = new URL("/a", origin)
  expect(rerouteInput(asked, "/")).toBeUndefined()
  expect(asked.pathname).toBe("/a")
  expect(rerouteInput(new URL("/a?back", origin), "/")).toBe("/written?back")
})
