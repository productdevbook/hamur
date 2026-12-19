import { expect, test } from "bun:test"
import { resourceName } from "./platform-name.ts"

test("a resource name keeps its letters and digits, and everything else is one inner -", () => {
  for (const [name, expected] of [
    ["my-site", "my-site"],
    ["example.com", "example-com"],
    ["My_Site", "my-site"],
    ["_a..b_", "a-b"],
    ["a".repeat(62) + ".com", "a".repeat(62)],
    ["a", "a-hamur-app"],
    ["...", "hamur-app"],
  ] as const)
    expect(resourceName(name)).toBe(expected)
})

test("a resource name is one a Worker and an R2 bucket take", () => {
  for (const name of ["", "a", "ab", "example.com", "my_site", "-x-", "a".repeat(80), "b".repeat(62) + "_c"])
    expect(resourceName(name)).toMatch(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/)
})
