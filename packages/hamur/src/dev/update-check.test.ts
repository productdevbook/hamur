import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createDefaults } from "../config/defaults.ts"
import { checkForUpdate, isNewer, startUpdateCheck, type UpdateCheckOptions } from "./update-check.ts"

let dir = ""
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-update-"))
})
afterEach(() => rm(dir, { recursive: true, force: true }))

const registry = (version: string) => {
  const calls: string[] = []
  const fetch: UpdateCheckOptions["fetch"] = async (url) => {
    calls.push(url)
    return { ok: true, json: async () => ({ version }) }
  }
  return { calls, fetch }
}
const run = (fetch: UpdateCheckOptions["fetch"], extra: Partial<UpdateCheckOptions> = {}) =>
  checkForUpdate({ fetch, now: () => 1_000_000, env: {}, cacheDir: dir, current: "1.1.0", ...extra })

test("a newer version prints the line once, the second run within 24 h does not fetch", async () => {
  const mock = registry("1.2.0")
  expect(await run(mock.fetch)).toBe("Hamur 1.2.0 is available (you have 1.1.0)")
  expect(mock.calls).toEqual(["https://registry.npmjs.org/hamur/latest"])
  expect(await run(mock.fetch, { now: () => 1_000_000 + 3_600_000 })).toBeUndefined()
  expect(mock.calls).toHaveLength(1)
  expect(await run(mock.fetch, { now: () => 1_000_000 + 25 * 3_600_000 })).toBe(
    "Hamur 1.2.0 is available (you have 1.1.0)",
  )
  expect(mock.calls).toHaveLength(2)
})

test("the same or an older version prints nothing", async () => {
  expect(await run(registry("1.1.0").fetch)).toBeUndefined()
  await rm(join(dir, "update-check.json"))
  expect(await run(registry("1.0.9").fetch)).toBeUndefined()
  expect(isNewer("1.10.0", "1.9.0")).toBe(true)
  expect(isNewer("2.0.0", "1.99.99")).toBe(true)
})

test("CI and HAMUR_NO_UPDATE_CHECK=1 never fetch", async () => {
  const mock = registry("9.0.0")
  expect(await run(mock.fetch, { env: { CI: "true" } })).toBeUndefined()
  expect(await run(mock.fetch, { env: { HAMUR_NO_UPDATE_CHECK: "1" } })).toBeUndefined()
  expect(mock.calls).toHaveLength(0)
})

test("a timeout, a failed status and bad JSON are silent", async () => {
  expect(
    await run(async () => {
      throw new DOMException("timed out", "TimeoutError")
    }),
  ).toBeUndefined()
  expect(await run(async () => ({ ok: false, json: async () => ({}) }))).toBeUndefined()
  expect(
    await run(async () => ({
      ok: true,
      json: async () => {
        throw new SyntaxError("bad")
      },
    })),
  ).toBeUndefined()
  expect(await run(async () => ({ ok: true, json: async () => ({ version: 3 }) }))).toBeUndefined()
})

test("the key is off by default", () => {
  expect(createDefaults(false).devServer?.updateCheck).toBe(false)
})

test("the dev start path calls no fetch with the default config and one with updateCheck on", async () => {
  const mock = registry("1.2.0")
  const lines: string[] = []
  const options: UpdateCheckOptions = { fetch: mock.fetch, now: () => 1, env: {}, cacheDir: dir, current: "1.1.0" }
  startUpdateCheck(createDefaults(false).devServer!.updateCheck === true, options, (line) => lines.push(line))
  await Bun.sleep(20)
  expect(mock.calls).toHaveLength(0)
  expect(lines).toEqual([])
  startUpdateCheck(true, options, (line) => lines.push(line))
  await Bun.sleep(50)
  expect(lines).toEqual(["Hamur 1.2.0 is available (you have 1.1.0)"])
})

test("a failed check prints one line under debug and nothing otherwise", async () => {
  const failures: Array<() => ReturnType<UpdateCheckOptions["fetch"]>> = [
    async () => {
      throw new DOMException("timed out", "TimeoutError")
    },
    async () => ({ ok: false, json: async () => ({}) }),
    async () => ({
      ok: true,
      json: async () => {
        throw new SyntaxError("bad json")
      },
    }),
  ]
  for (const fail of failures) {
    const lines: string[] = []
    startUpdateCheck(
      true,
      {
        fetch: fail,
        now: () => 1,
        env: {},
        cacheDir: dir,
        current: "1.1.0",
        onFailure: (message) => lines.push(`The update check failed: ${message}`),
      },
      (line) => lines.push(line),
    )
    await Bun.sleep(30)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toStartWith("The update check failed: ")
    const quiet: string[] = []
    startUpdateCheck(true, { fetch: fail, now: () => 1, env: {}, cacheDir: dir, current: "1.1.0" }, (line) =>
      quiet.push(line),
    )
    await Bun.sleep(30)
    expect(quiet).toEqual([])
  }
})
