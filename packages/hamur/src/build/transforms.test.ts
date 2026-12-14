import { expect, test } from "bun:test"
import type { AdapterTransform } from "../adapter/types.ts"
import { createChainCache, runChain, type StepContext } from "./transform-chain.ts"
import { adapterStep } from "./transforms.ts"

const ctx: StepContext = {
  id: "/app/app/pages/a.ts",
  path: "/app/app/pages/a.ts",
  namespace: "file",
  loader: "ts",
  target: "client",
  dev: true,
  rootDir: "/app",
}

test("an adapter step's version is part of the dev cache key: a change runs it again on the same text, none returns the cached output", async () => {
  let stamp = 1
  const seen: string[] = []
  const inline: AdapterTransform = {
    name: "inline-note",
    filter: { id: /\/pages\/a\.ts$/ },
    version: (id) => {
      seen.push(id)
      return stamp
    },
    transform: (code) => code.replace("NOTE", `note ${stamp}`),
  }
  let runs = 0
  const counted: AdapterTransform = {
    ...inline,
    transform: (code, context) => (runs++, inline.transform(code, context)),
  }
  const step = adapterStep(counted, "@hamur/adapter-angular")
  const cache = createChainCache()
  const run = async () => (await runChain([step], "const text = NOTE", ctx, cache))?.code

  expect(await run()).toBe("const text = note 1")
  expect(await run()).toBe("const text = note 1")
  expect(runs).toBe(1)
  stamp = 2
  expect(await run()).toBe("const text = note 2")
  expect(await run()).toBe("const text = note 2")
  expect(runs).toBe(2)
  expect(new Set(seen)).toEqual(new Set([ctx.id]))
})

test("an adapter step's version that is not a function fails with the adapter's label, the step's name and its type", () => {
  const step = (version: unknown) =>
    adapterStep(
      { name: "hamur-angular-compile", filter: { id: /\.ts$/ }, version: version as never, transform: (code) => code },
      "@hamur/adapter-angular",
    )
  expect(() => step(1)).toThrow(
    'HAMUR_E1396 @hamur/adapter-angular transforms(): "hamur-angular-compile" version must be a function (got number)',
  )
  expect(() => step("v1")).toThrow('"hamur-angular-compile" version must be a function (got string)')
  expect(() => step(() => 1)).not.toThrow()
  expect(() => step(undefined)).not.toThrow()
})

test("a build calls no version", async () => {
  let asked = 0
  const step = adapterStep(
    {
      name: "inline-note",
      filter: { id: /\.ts$/ },
      version: () => ++asked,
      transform: (code) => code.replace("NOTE", "note"),
    },
    "@hamur/adapter-angular",
  )
  expect((await runChain([step], "NOTE", { ...ctx, dev: false }))?.code).toBe("note")
  expect(asked).toBe(0)
})
