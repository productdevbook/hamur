import { expect, test } from "bun:test"
import { Glob } from "bun"
import { join } from "node:path"

const PACKAGES = join(import.meta.dir, "../packages")
const SHARED =
  /^\s*(?:export\s+)?(?:interface\s+(?:RouterApi|RouteValue|NavigationState|NavigationValue|ErrorValue)\b|type\s+(?:GetCachedData|GetCachedDataCause|AsyncDataHandler)\b)/

test("no adapter declares a type that hamur/adapter defines", async () => {
  const found: string[] = []
  for await (const file of new Glob("adapter-*/src/**/*.{ts,tsx,svelte,vue}").scan(PACKAGES)) {
    if (file.includes("/test/") || file.includes("/runtime/")) continue
    const lines = (await Bun.file(join(PACKAGES, file)).text()).split("\n")
    lines.forEach((line, index) => {
      if (SHARED.test(line)) found.push(`packages/${file}:${index + 1}: ${line.trim()}`)
    })
  }
  expect(found).toEqual([])
})
