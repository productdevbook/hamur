import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { $fetch, callHandler, fetch, mockEvent, setup, useTestContext } from "../packages/hamur/src/test/index.ts"
import { linkPackages } from "./utils/app.ts"

const FIXTURE = join(import.meta.dir, "fixtures/conformance-react")

// A fixture has no node_modules of its own: the copy gets the workspace links an installed app has.
const root = await mkdtemp(join(tmpdir(), "hamur-mock-event-"))
await cp(FIXTURE, root, {
  recursive: true,
  filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
})
await linkPackages(root)
const { getApiHello } = (await import(
  join(root, "server/api/hello.get.ts")
)) as typeof import("./fixtures/conformance-react/server/api/hello.get.ts")
const { postApiEcho } = (await import(
  join(root, "server/api/echo.post.ts")
)) as typeof import("./fixtures/conformance-react/server/api/echo.post.ts")

setup({ rootDir: root })
afterAll(() => rm(root, { recursive: true, force: true }))

test("in process, $fetch calls the handler and no port is open", async () => {
  expect(useTestContext().server).toBe("in-process")
  expect(() => useTestContext().url()).toThrow("hamur/test: url() needs a port")
  expect(await $fetch("/api/hello")).toEqual({ hello: "world" })
})

test("a Markdown page of the app builds and answers", async () => {
  const about = await fetch("/about")
  expect(about.status).toBe(200)
  expect(await about.text()).toContain("<html")
})

test("callHandler answers the fixture's routes without a server", async () => {
  const hello = await callHandler(getApiHello, mockEvent("/api/hello"))
  expect(hello.status).toBe(200)
  expect(await hello.json()).toEqual({ hello: "world" })
  const echo = await callHandler(postApiEcho, mockEvent("/api/echo", { body: { a: 1 } }))
  expect(await echo.json()).toEqual({ posted: { a: 1 } })
})

test("nothing is written into the fixture or its copy's source", () => {
  expect(existsSync(join(FIXTURE, ".output"))).toBe(false)
  expect(existsSync(join(FIXTURE, ".hamur"))).toBe(false)
  expect(existsSync(join(root, ".output"))).toBe(false)
  expect(existsSync(join(root, ".hamur"))).toBe(false)
})
