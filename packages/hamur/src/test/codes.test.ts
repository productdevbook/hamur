import { afterAll, expect, test } from "bun:test"
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { read } from "../app/read.ts"
import { launchChrome } from "./browser/cdp.ts"
import { PageError, type Driver } from "./browser/driver.ts"
import { wrap } from "./browser/page.ts"
import { registerEndpoint } from "./endpoints.ts"
import { useTestLoader } from "./loader.ts"
import { mountServer } from "./mount.ts"
import { createRouteStub } from "./route-stub.ts"
import { checkPreset, waitForAnswer } from "./setup.ts"
import { useFakeTime } from "./time.ts"

const dir = mkdtempSync(join(tmpdir(), "hamur-test-codes-"))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const codeOf = async (run: () => unknown): Promise<string | undefined> => {
  try {
    await run()
  } catch (error) {
    return (error as { code?: string }).code
  }
  return undefined
}

test("a Chrome that exits before it prints its DevTools URL", async () => {
  const file = join(dir, "chrome")
  writeFileSync(file, "#!/bin/sh\nexit 3\n")
  chmodSync(file, 0o755)
  expect(await codeOf(() => launchChrome(file, 5_000))).toBe("HAMUR_E1334")
})

function driver(over: Partial<Driver> = {}): Driver {
  return {
    backend: "cdp",
    navigate: async () => {},
    evaluate: async () => false,
    click: async () => {},
    insertText: async () => {},
    press: async () => {},
    reload: async () => {},
    screenshot: async () => new Blob(),
    close: async () => {},
    ...over,
  }
}

test("a page step that finds nothing, a script that throws, a backend without events and a closed page", async () => {
  const { page } = wrap(
    driver({
      evaluate: async (expression) => {
        if (expression.includes("throw")) throw new PageError("boom")
        return false
      },
    }),
    [],
    undefined,
    "load",
  )
  expect(await codeOf(() => page.waitFor("#nothing", { timeout: 100 }))).toBe("HAMUR_E1335")
  expect(await codeOf(() => page.evaluate("throw new Error('x')"))).toBe("HAMUR_E1335")
  expect(await codeOf(() => page.requests)).toBe("HAMUR_E1332")
  await page.close()
  expect(await codeOf(() => page.waitFor("#nothing"))).toBe("HAMUR_E1336")
})

test("a preset that builds no server for the server asked for", async () => {
  expect(await codeOf(() => checkPreset("static", "bun"))).toBe("HAMUR_E1338")
  expect(await codeOf(() => checkPreset("bun", "node"))).toBe("HAMUR_E1338")
})

test("a test app process that exits before it answers", async () => {
  const child = {
    pid: undefined,
    output: () => "boom",
    exitCode: () => 2,
    exited: Promise.resolve(2),
    stop: async () => {},
  }
  expect(await codeOf(() => waitForAnswer(child, "hamur dev", () => undefined, Date.now() + 1_000, 1_000))).toBe(
    "HAMUR_E1339",
  )
})

test("registerEndpoint and createRouteStub refuse what they cannot answer or render", async () => {
  expect(await codeOf(() => registerEndpoint("api/x", () => ({})))).toBe("HAMUR_E1340")
  expect(await codeOf(() => registerEndpoint("/api/x", 3 as never))).toBe("HAMUR_E1340")
  const component = () => null
  expect(
    await codeOf(() =>
      createRouteStub([
        { path: "/a", component },
        { path: "/a", component },
      ] as never),
    ),
  ).toBe("HAMUR_E1343")
  expect(await codeOf(() => createRouteStub([{ path: "/a" }] as never))).toBe("HAMUR_E1343")
  expect(await codeOf(() => createRouteStub([{ path: "/a", component }], { initialURL: "/zzz" } as never))).toBe(
    "HAMUR_E1343",
  )
  expect(await codeOf(() => createRouteStub([{ path: "a", component }] as never))).toBe("HAMUR_E1342")
})

test.each([
  ["a value", 1],
  ["nothing", undefined],
  ["a function", () => 1],
  ["a call without its input", { fn: () => 1, lazy: false }],
])("createRouteStub refuses %s in reads, also of a child", async (_, post) => {
  const component = () => null
  const bad = { path: "/a", component, reads: { ok: read(() => 1), post } }
  const problem = 'hamur/test: createRouteStub route "/a" has reads.post, which read() did not make'
  for (const routes of [[bad], [{ path: "/", component, children: [bad] }]]) {
    expect(await codeOf(() => createRouteStub(routes as never, { initialURL: "/a" }))).toBe("HAMUR_E1343")
    expect(() => createRouteStub(routes as never, { initialURL: "/a" })).toThrow(problem)
  }
})

test("a preload that serves another app", async () => {
  const mount = Symbol.for("hamur.test.mount")
  const loader = Symbol.for("hamur.test.loader")
  const registry = globalThis as unknown as Record<symbol, unknown>
  const saved = [registry[mount], registry[loader]]
  registry[mount] = { rootDir: "/elsewhere", server: new Promise(() => {}) }
  registry[loader] = { rootDir: "/elsewhere", loader: new Promise(() => {}) }
  try {
    expect(await codeOf(() => mountServer())).toBe("HAMUR_E1345")
    expect(await codeOf(() => useTestLoader())).toBe("HAMUR_E1345")
  } finally {
    registry[mount] = saved[0]
    registry[loader] = saved[1]
  }
})

test("the fake clock started twice, and advanced by a negative number", async () => {
  const clock = useFakeTime(0)
  try {
    expect(await codeOf(() => useFakeTime())).toBe("HAMUR_E1347")
    expect(await codeOf(() => clock.advance(-1))).toBe("HAMUR_E1347")
  } finally {
    clock.restore()
  }
})
