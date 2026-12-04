import { expect, test } from "bun:test"
import { isFrameworkPackage } from "./packages.ts"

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
