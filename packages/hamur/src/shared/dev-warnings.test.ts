import { expect, test } from "bun:test"
import { createSlowWatch, instantMessage, outletMessage, slowMessage } from "./dev-warnings.ts"

test("the slow message names the kind, the call, the time in seconds and the path", () => {
  expect(slowMessage("loader", "blog-slug", 4000, "/blog/x")).toBe(
    "loader of blog-slug is still running after 4 s (/blog/x)",
  )
  expect(slowMessage("read", "post of blog-slug", 4000, "/blog/x")).toBe(
    "read post of blog-slug is still running after 4 s (/blog/x)",
  )
  expect(slowMessage("middleware", "auth", 1500, "/admin")).toBe(
    "middleware auth is still running after 1.5 s (/admin)",
  )
  expect(slowMessage("plugin", "session", 4000, undefined)).toBe("plugin session is still running after 4 s")
  expect(slowMessage("async data", "user", 250, "/")).toBe("async data user is still running after 0.25 s (/)")
})

test("the outlet and instant messages", () => {
  expect(outletMessage("parent", "parent-child")).toBe(`Route "parent" rendered no Outlet; "parent-child" is not shown`)
  expect(instantMessage("/slow", 300.4, "app/pages/slow.tsx")).toBe("/slow blocked 300 ms on app/pages/slow.tsx")
})

test("a call still running after the time warns once, with its own result given back", async () => {
  const warnings: string[] = []
  const slow = createSlowWatch(20, (message) => warnings.push(message))
  const value = await slow("middleware", "a", "/a", async () => {
    await Bun.sleep(90)
    return 7
  })
  expect(value).toBe(7)
  await Bun.sleep(60)
  expect(warnings).toEqual(["middleware a is still running after 0.02 s (/a)"])
})

test("a call that settles in time, throws or returns at once leaves no timer to fire", async () => {
  const warnings: string[] = []
  const slow = createSlowWatch(40, (message) => warnings.push(message))
  await slow("middleware", "fast", "/", async () => 1)
  await slow("middleware", "rejects", "/", async () => Promise.reject(new Error("x"))).catch(() => {})
  expect(() =>
    slow("middleware", "throws", "/", () => {
      throw new Error("y")
    }),
  ).toThrow("y")
  expect(slow("plugin", "sync", undefined, () => 3)).toBe(3)
  await Bun.sleep(100)
  expect(warnings).toEqual([])
})
