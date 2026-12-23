import { describe, expect, test } from "bun:test"
import { awaitsAtTopLevel, createLoadRecord, namespaceReads, recordedPlugins } from "./core-chunk.ts"

const printed = (code: string) => new Bun.Transpiler({ loader: "tsx" }).transformSync(code)

describe("awaitsAtTopLevel", () => {
  test.each([
    "const x = await load()",
    "if (on) { await load() }",
    "for await (const x of list) use(x)",
    "for (const x of list) { try { await x } catch (error) { } }",
    "const f = async () => 1; await f()",
    "const f = async () => { await a }, b = await f()",
    "export const { a } = await import('./a')",
    "switch (x) { case 1: await y }",
  ])("finds the await of %s", (code) => {
    expect(awaitsAtTopLevel(printed(code))).toBe(true)
  })

  test.each([
    "async function f() { await x }",
    "async function f() { if (a) { for (const b of c) { await b } } }",
    "const f = async () => await x",
    "const f = once('index', async () => (await files[at('index')]()).list)",
    "const f = async ({ a }) => { await a }",
    "const o = { async load() { await x }, get: async (a) => [await a, await b] }",
    "class A { async load() { return await x } static async go(a = {}) { await a } }",
    "const text = 'await x' // await y",
    "list.map(async (x) => ({ x: await x }))",
  ])("leaves %s", (code) => {
    expect(awaitsAtTopLevel(printed(code))).toBe(false)
  })
})

test("namespaceReads lists the members read, or nothing for a namespace used as a value", () => {
  expect(namespaceReads('import * as Menu from "menu"; render(Menu.Root, Menu.Item, Menu.Root)', "Menu")).toEqual([
    "Root",
    "Item",
  ])
  expect(namespaceReads('import * as adapter from "a"; start({ adapter })', "adapter")).toBeUndefined()
  expect(namespaceReads('import * as $ from "a"; x.$; "$ alone"', "$")).toEqual([])
})

test("a second build answers from the first one's loads and adds the import after the code and before its map", async () => {
  let loads = 0
  const record = createLoadRecord()
  const plugin: Bun.BunPlugin = {
    name: "virtual",
    setup(build) {
      build.onResolve({ filter: /^v:/ }, ({ path }) => ({ path: path.slice(2), namespace: "v" }))
      build.onLoad({ filter: /.*/, namespace: "v" }, ({ path }) => {
        loads++
        return {
          contents:
            path === "core"
              ? "console.log('core')"
              : `"use client";\nconsole.log('${path}')\n//# sourceMappingURL=data:application/json;base64,e30=`,
          loader: "js",
        }
      })
    },
  }
  const build = (added?: Map<string, string>) =>
    Bun.build({ entrypoints: ["v:page"], plugins: recordedPlugins([plugin], record, added), minify: false })
  await build()
  expect(loads).toBe(1)
  const output = await build(new Map([["v:page", "v:core"]]))
  expect(loads).toBe(2)
  const code = await output.outputs[0]!.text()
  expect(code).toContain('console.log("core")')
  expect(code).toContain('console.log("page")')
})
