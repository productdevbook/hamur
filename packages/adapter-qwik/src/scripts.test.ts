import { expect, test } from "bun:test"
import { executedScripts, executes } from "./scripts.ts"

test("an attribute that only ends in src or type does not count as src or type", () => {
  expect(executes(' data-src="/asset.js"')).toBe(true)
  expect(executes(' data-type="qwik/state"')).toBe(true)
  expect(executedScripts('<script data-src="/asset.js">run()</script>')).toEqual(["run()"])
})

test("a real src, or a data type, is not an inline script that runs", () => {
  expect(executes(' src="/a.js"')).toBe(false)
  expect(executes(' async src="/a.js"')).toBe(false)
  expect(executes(' type="qwik/state"')).toBe(false)
  expect(executes(' id="qwikloader" type="module"')).toBe(true)
  expect(executes("")).toBe(true)
})
