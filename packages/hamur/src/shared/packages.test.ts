import { expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { compatibleRange, isFrameworkPackage } from "./packages.ts"

test("isFrameworkPackage takes hamur, the adapters and the modules, and leaves the UI libraries", () => {
  for (const name of ["hamur", "@hamur/adapter-react", "@hamur/adapter-html", "@hamur/i18n", "@hamur/starters"])
    expect(isFrameworkPackage(name), name).toBe(true)
  for (const name of [
    "@hamur/ui-angular",
    "@hamur/ui-core",
    "@hamur/ui-dom",
    "@hamur/ui-mcp",
    "@hamur/ui-nuxt",
    "@hamur/ui-react",
    "@hamur/ui-solid",
    "@hamur/ui-svelte",
    "@hamur/ui-vue",
    "@hamur/ui-web",
    "@hamur/emoji-data",
    "@hamur/phone-data",
    "react",
    "hamur-vscode",
  ])
    expect(isFrameworkPackage(name), name).toBe(false)
})

test("every package of packages/ui* is a UI library and every other one is released with hamur", () => {
  const packages = join(import.meta.dir, "../../..")
  for (const dir of readdirSync(packages)) {
    const manifest = join(packages, dir, "package.json")
    const { name } = JSON.parse(readFileSync(manifest, "utf8")) as { name: string }
    if (name !== "create-hamur") expect(isFrameworkPackage(name), name).toBe(!/^ui(?:-|$)/.test(dir))
  }
})

test("compatibleRange keeps the minor below 1.0 and the major from 1.0", () => {
  expect(compatibleRange("0.0.9")).toBe(">=0.0.9 <0.1.0")
  expect(compatibleRange("0.3.2")).toBe(">=0.3.2 <0.4.0")
  expect(compatibleRange("1.4.0")).toBe("^1.4.0")
  for (const version of ["0.0.9", "0.0.10", "0.0.99"])
    expect(Bun.semver.satisfies(version, compatibleRange("0.0.9"))).toBe(true)
  expect(Bun.semver.satisfies("0.1.0", compatibleRange("0.0.9"))).toBe(false)
  expect(Bun.semver.satisfies("0.0.8", compatibleRange("0.0.9"))).toBe(false)
})
