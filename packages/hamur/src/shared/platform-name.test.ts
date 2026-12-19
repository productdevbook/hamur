import { expect, test } from "bun:test"
import { platformName, resourceName } from "./platform-name.ts"

test("a name keeps its letters and digits, and everything else is one inner -", () => {
  for (const [name, expected] of [
    ["my-site", "my-site"],
    ["example.com", "example-com"],
    ["My_Site", "my-site"],
    ["_a..b_", "a-b"],
    ["a".repeat(62) + ".com", "a".repeat(62)],
    ["...", ""],
  ] as const)
    expect(platformName(name)).toBe(expected)
})

test("a resource name is one a Worker and an R2 bucket take", () => {
  expect([resourceName("a"), resourceName(""), resourceName("abc")]).toEqual(["a-hamur-app", "hamur-app", "abc"])
  for (const name of ["", "a", "ab", "example.com", "my_site", "-x-", "a".repeat(80), "b".repeat(62) + "_c"])
    expect(resourceName(name)).toMatch(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/)
})
