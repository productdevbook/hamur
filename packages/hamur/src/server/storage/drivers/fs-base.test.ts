import { expect, test } from "bun:test"
import { driveBase } from "./fs.ts"

test("on Windows the path of a file URL loses its leading slash before the drive letter", () => {
  expect(driveBase("/C:/Users/me/app/.data/cf-cache", "win32")).toBe("C:/Users/me/app/.data/cf-cache")
  expect(driveBase("/d:\\a\\app", "win32")).toBe("d:\\a\\app")
})

test("on Windows a path that names no drive is left as it is", () => {
  for (const base of [".data/kv", "/srv/data", "C:/data", "//host/share/data", "/C/data"])
    expect(driveBase(base, "win32")).toBe(base)
})

test("off Windows every path is left as it is", () => {
  expect(driveBase("/C:/data", "linux")).toBe("/C:/data")
  expect(driveBase("/C:/data", "darwin")).toBe("/C:/data")
})
