import { afterAll, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import type { WireLogRecord } from "../log/wire.ts"
import { CONSOLE_MAX_BYTES, CONSOLE_TEXT_MAX, consoleForwards } from "../shared/dev-console.ts"
import { consoleMessage, createConsoleForwarder, firstAppFrame } from "./console.ts"

const dir = await mkdtemp(join(tmpdir(), "hamur-console-"))
afterAll(() => rm(dir, { recursive: true, force: true }))

const SOURCE = [
  "export function render() {",
  "  const a = 1;",
  "  const b = 2;",
  '  console.warn("x");',
  "  return a + b;",
  "}",
  "",
].join("\n")

async function bundle(): Promise<{ file: string; stack: string; served: Record<string, string> }> {
  const file = join(dir, "page.ts")
  await writeFile(file, SOURCE)
  const result = await Bun.build({
    entrypoints: [file],
    sourcemap: "linked",
    target: "browser",
    outdir: join(dir, "out"),
    naming: "bundle.js",
  })
  const js = await result.outputs.find((output) => output.kind === "entry-point")!.text()
  const map = JSON.stringify({
    ...JSON.parse(await result.outputs.find((output) => output.kind === "sourcemap")!.text()),
    sources: [pathToFileURL(file).href],
  })
  const line = js.split("\n").findIndex((text) => text.includes("console.warn")) + 1
  const column = js.split("\n")[line - 1]!.indexOf("console.warn") + 1
  const base = "http://localhost:3000/_bun/client/bundle.js"
  return {
    file,
    stack: `Error\n    at wrapper (http://localhost:3000/_bun/client/dev-console.js:1:1)\n    at render (${base}:${line}:${column})`,
    served: { [base]: js, [`${base}.map`]: map },
  }
}

test('consoleForwards: true every method, "warn" warn and error, "error" error, false none', () => {
  const methods = ["log", "info", "debug", "warn", "error"]
  expect(methods.filter((method) => consoleForwards(true, method))).toEqual(methods)
  expect(methods.filter((method) => consoleForwards("warn", method))).toEqual(["warn", "error"])
  expect(methods.filter((method) => consoleForwards("error", method))).toEqual(["error"])
  expect(methods.filter((method) => consoleForwards(false, method))).toEqual([])
  expect(consoleForwards(true, "table")).toBe(false)
})

test("consoleMessage accepts only { level, text, stack } strings of a forwarded level and cuts the text", () => {
  expect(consoleMessage({ type: "console", level: "warn", text: "x", stack: "s" }, true)).toEqual({
    method: "warn",
    text: "x",
    stack: "s",
  })
  expect(consoleMessage({ type: "console", level: "log", text: "x", stack: "s" }, "warn")).toBeUndefined()
  expect(consoleMessage({ type: "console", level: "error", text: "x", stack: "s" }, false)).toBeUndefined()
  for (const bad of [
    null,
    "x",
    1,
    [],
    {},
    { level: "warn", text: 1, stack: "" },
    { level: "warn", text: "x" },
    { level: "table", text: "x", stack: "" },
    { level: "__proto__", text: "x", stack: "" },
  ]) {
    expect(consoleMessage(bad, true)).toBeUndefined()
  }
  expect(consoleMessage({ level: "log", text: "a".repeat(CONSOLE_TEXT_MAX + 5), stack: "" }, true)!.text).toHaveLength(
    CONSOLE_TEXT_MAX,
  )
  expect(CONSOLE_MAX_BYTES).toBeGreaterThan(CONSOLE_TEXT_MAX)
})

test("firstAppFrame maps the first frame outside the dev client to a path relative to the root", async () => {
  const { stack, served } = await bundle()
  const asked: string[] = []
  const load = async (url: string) => (asked.push(url), served[url])
  expect(await firstAppFrame(stack, load, (path) => path, dir)).toBe("page.ts:4")
  const onWindows = (path: string) =>
    path.startsWith(dir) ? `C:\\app\\pages\\${path.slice(dir.length + 1).replaceAll("/", "\\")}` : path
  expect(await firstAppFrame(stack, load, onWindows, "C:\\app")).toBe("pages/page.ts:4")
  expect(
    await firstAppFrame(
      `Error\n    at x (https://evil.example/etc/passwd:1:1)`,
      async () => undefined,
      (path) => path,
      dir,
    ),
  ).toBeUndefined()
  expect(asked.every((url) => url.startsWith("http://localhost:3000/_bun/client/"))).toBe(true)
})

test("a frame that does not map to an app file gives no location", async () => {
  expect(
    await firstAppFrame(
      "Error\n    at x (http://h/_bun/client/a.js:1:1)",
      async () => undefined,
      (path) => path,
      dir,
    ),
  ).toBeUndefined()
  expect(
    await firstAppFrame(
      "Error\n    at x (/etc/passwd:1:1)",
      async () => "x",
      (path) => path,
      dir,
    ),
  ).toBeUndefined()
})

test("the forwarder writes [browser] records with the source location and ignores what the mode does not forward", async () => {
  const { stack, served } = await bundle()
  const written: WireLogRecord[] = []
  const forward = createConsoleForwarder({
    mode: "warn",
    root: dir,
    load: async (url) => served[url],
    appPath: (path) => path,
    write: (record) => void written.push(record),
  })
  forward({ type: "console", level: "warn", text: "x", stack })
  forward({ type: "console", level: "log", text: "quiet", stack })
  forward({ type: "console", level: "error", text: "no stack", stack: "" })
  forward("not an object")
  await forward.idle()
  expect(written.map(({ level, msg, bindings }) => ({ level, msg, bindings }))).toEqual([
    { level: "warn", msg: "warn x (page.ts:4)", bindings: { name: "browser" } },
    { level: "error", msg: "error no stack", bindings: { name: "browser" } },
  ])
})

test("log and info become info records and debug stays debug", async () => {
  const written: WireLogRecord[] = []
  const forward = createConsoleForwarder({
    mode: true,
    root: dir,
    load: async () => undefined,
    appPath: (path) => path,
    write: (record) => void written.push(record),
  })
  for (const level of ["log", "info", "debug"]) forward({ level, text: level, stack: "" })
  await forward.idle()
  expect(written.map(({ level, msg }) => [level, msg])).toEqual([
    ["info", "log log"],
    ["info", "info info"],
    ["debug", "debug debug"],
  ])
})

test("records are written in arrival order even when the first mapping is slow", async () => {
  const { stack, served } = await bundle()
  const written: string[] = []
  const load = async (url: string) => {
    await Bun.sleep(url.endsWith(".map") ? 50 : 0)
    return served[url]
  }
  const forward = createConsoleForwarder({
    mode: true,
    root: dir,
    load,
    appPath: (path) => path,
    write: (record) => void written.push(record.msg),
  })
  forward({ level: "log", text: "a", stack })
  forward({ level: "log", text: "b", stack: "" })
  forward({ level: "log", text: "c", stack })
  await forward.idle()
  expect(written).toEqual(["log a (page.ts:4)", "log b", "log c (page.ts:4)"])
})

test("one bundle and map are loaded once for many messages until reset", async () => {
  const { stack, served } = await bundle()
  let loads = 0
  const load = async (url: string) => (loads++, served[url])
  const forward = createConsoleForwarder({ mode: true, root: dir, load, appPath: (path) => path, write: () => {} })
  for (let i = 0; i < 20; i++) forward({ level: "log", text: String(i), stack })
  await forward.idle()
  const once = loads
  forward({ level: "log", text: "again", stack })
  await forward.idle()
  expect(loads).toBe(once)
  forward.reset()
  forward({ level: "log", text: "after", stack })
  await forward.idle()
  expect(loads).toBeGreaterThan(once)
})

test("a full queue drops new messages and one note counts them", async () => {
  const written: string[] = []
  const forward = createConsoleForwarder({
    mode: true,
    root: dir,
    load: async () => undefined,
    appPath: (path) => path,
    write: (record) => void written.push(record.msg),
  })
  for (let i = 0; i < 250; i++) forward({ level: "log", text: String(i), stack: "" })
  await forward.idle()
  expect(written).toHaveLength(202)
  expect(written.at(-1)).toBe("dropped 49 browser console messages")
})

test("control characters are stripped and a multi-line message cannot imitate a runner line", () => {
  expect(consoleMessage({ level: "log", text: "a\x1b]52;c;ZZ\x07b\r\u009bc\td", stack: "" }, true)!.text).toBe(
    "a]52;c;ZZbc\td",
  )
  expect(consoleMessage({ level: "log", text: "x\n[hamur] GET / 200", stack: "" }, true)!.text).toBe(
    "x\n  [hamur] GET / 200",
  )
  expect(
    consoleMessage({ level: "log", text: "x", stack: "Error\x1b[2J\n at a (http://h/a.js:1:1)" }, true)!.stack,
  ).toBe("Error[2J\n at a (http://h/a.js:1:1)")
})
