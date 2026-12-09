import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { checkClocks, clockViolations, MESSAGE } from "./check-clocks.ts"

const roots: string[] = []

function tree(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-clocks-"))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const lines = (text: string) => clockViolations("a.test.ts", text).map((violation) => violation.line)

test("a clock difference compared in an expect is reported with file:line and the message", () => {
  const root = tree({
    "packages/x/src/a.test.ts": `test("x", () => {\n  const start = performance.now()\n  expect(performance.now() - start).toBeLessThan(250)\n})\n`,
  })
  expect(checkClocks(root)).toEqual([{ file: "packages/x/src/a.test.ts", line: 3, detail: MESSAGE }])
  expect(MESSAGE).toBe(
    "asserts elapsed time; assert order or counts, use a fake clock, or, when speed is the behaviour under test, put `// real clock: <reason>` on the line above",
  )
})

test("Date.now, Bun.nanoseconds and every comparison are reported", () => {
  const text = [
    `expect(Date.now() - a).toBeGreaterThan(5)`,
    `expect(Bun.nanoseconds() - a).toBeLessThanOrEqual(5)`,
    `expect(performance.now() - a).toBeGreaterThanOrEqual(5)`,
    `expect(performance.now() - a).toBeCloseTo(5, 0)`,
  ].join("\n")
  expect(lines(text)).toEqual([1, 2, 3, 4])
})

test("a duration taken into a variable, a destructured helper result or a name derived from one is reported", () => {
  const text = [
    `const took = performance.now() - start`,
    `expect(took).toBeLessThan(5)`,
    `async function readTimed() { return { end: performance.now() - start } }`,
    `const { end } = await readTimed()`,
    `expect(end).toBeLessThan(5)`,
    `let waiting`,
    `waiting = took`,
    `expect(waiting! - took).toBeGreaterThan(5)`,
    `expect(row.ms).toBeLessThan(5)`,
    `expect(plugin.duration).toBeGreaterThanOrEqual(5)`,
  ].join("\n")
  expect(lines(text)).toEqual([2, 5, 8, 9, 10])
})

test("a name taken from a later assignment that is not a duration is not reported", () => {
  const text = `const at = performance.now() - start\nconst at = html.indexOf("x")\nexpect(at).toBeLessThan(html.length)\n`
  expect(lines(text)).toEqual([])
})

test("order, counts, a comparison with zero, a file time and a fake clock are not reported", () => {
  const text = [
    `expect(events).toEqual(["a:start", "b:start"])`,
    `expect(calls).toBeLessThan(11)`,
    `expect(row.ms).toBeGreaterThan(0)`,
    `expect(stat.mtimeMs).toBeGreaterThan(1_000_000)`,
    `setSystemTime(new Date("2026-11-04T12:00:00Z"))`,
    `expect(Date.now()).toBe(1793793600000)`,
    `expect(html.indexOf("a")).toBeLessThan(html.indexOf("b"))`,
  ].join("\n")
  expect(lines(text)).toEqual([])
})

test("a real clock comment on the line, above it, or above the run of assertions it covers lets them stand", () => {
  const text = [
    `expect(performance.now() - a).toBeGreaterThan(5) // real clock: the timeout is the behaviour under test`,
    `// real clock: the timeout is the behaviour under test`,
    `expect(performance.now() - a).toBeGreaterThan(5)`,
    `expect(performance.now() - a).toBeLessThan(500)`,
    `expect(performance.now() - a).toBeLessThan(500)`,
    `const next = 1`,
    `expect(performance.now() - a).toBeLessThan(500)`,
  ].join("\n")
  expect(lines(text)).toEqual([7])
})

test("a real clock comment without a reason does not count", () => {
  expect(lines(`// real clock:\nexpect(performance.now() - a).toBeGreaterThan(5)\n`)).toEqual([2])
})

test("only test files are read", () => {
  const root = tree({
    "packages/x/src/a.ts": `expect(performance.now() - start).toBeLessThan(250)\n`,
    "tests/conformance/suite.ts": `expect(performance.now() - start).toBeLessThan(250)\n`,
    "tests/utils/synced.ts": `expect(performance.now() - start).toBeLessThan(250)\n`,
    "tests/fixtures/app/page.ts": `expect(performance.now() - start).toBeLessThan(250)\n`,
  })
  expect(checkClocks(root).map((violation) => violation.file)).toEqual([
    "tests/conformance/suite.ts",
    "tests/utils/synced.ts",
  ])
})
