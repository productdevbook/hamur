import { expect, test } from "bun:test"
import { join } from "node:path"
import { doorPath } from "./door.ts"

test("doorPath reads a relative specifier from the importer's folder and keeps an absolute one", () => {
  expect(doorPath("/app/server/index.ts", "./api/a.ts")).toBe(join("/app/server", "api/a.ts"))
  expect(doorPath("/app/server/index.ts", "/pkg/src/server/a.ts")).toBe("/pkg/src/server/a.ts")
})

test("doorPath keeps a file on another Windows drive, as importPath writes it", () => {
  const importer = "C:\\Temp\\hamur-app-x\\app\\.hamur\\content\\server\\door.ts"
  expect(doorPath(importer, "D:/a/hamur/hamur/packages/content/src/server/endpoint.ts")).toBe(
    "D:/a/hamur/hamur/packages/content/src/server/endpoint.ts",
  )
})

test("doorPath names no path for a package", () => {
  expect(doorPath("/app/server/index.ts", "some-package")).toBeUndefined()
  expect(doorPath("/app/server/index.ts", "#server/billing")).toBeUndefined()
})
