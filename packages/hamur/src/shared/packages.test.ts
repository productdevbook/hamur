import { expect, test } from "bun:test"
import { compatibleRange, isFrameworkPackage } from "./packages.ts"

test("isFrameworkPackage takes hamur, the adapters and the modules, and leaves the UI kit", () => {
  for (const name of ["hamur", "@hamur/adapter-react", "@hamur/adapter-html", "@hamur/i18n", "@hamur/starters"])
    expect(isFrameworkPackage(name)).toBe(true)
  for (const name of [
    "@hamur/react",
    "@hamur/vue",
    "@hamur/svelte",
    "@hamur/solid",
    "@hamur/angular",
    "@hamur/web",
    "@hamur/ui-core",
    "@hamur/ui-dom",
    "react",
    "hamur-vscode",
  ])
    expect(isFrameworkPackage(name)).toBe(false)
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
