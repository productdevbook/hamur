import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { atLeast, bunRefusal, MIN_BUN, MIN_NODE, MIN_NODE_MAJOR, nodeRefusal, requireNode } from "./runtimes.ts"

const repository = join(import.meta.dir, "../../../..")

describe("atLeast", () => {
  test("compares major, minor and patch numerically", () => {
    expect(atLeast("1.4.4", "1.4.4")).toBe(true)
    expect(atLeast("1.10.0", "1.4.4")).toBe(true)
    expect(atLeast("1.4.3", "1.4.4")).toBe(false)
    expect(atLeast("1.3.99", "1.4.4")).toBe(false)
    expect(atLeast("2.0.0", "1.4.4")).toBe(true)
  })

  test("reads a prerelease or build suffix as its release", () => {
    expect(atLeast("1.4.4-canary.1", "1.4.4")).toBe(true)
    expect(atLeast("26.0.0-nightly", "26.0.0")).toBe(true)
  })
})

describe("bunRefusal", () => {
  test("names the minimum, the version in use and the fix", () => {
    expect(bunRefusal("1.4.5")?.message).toBe(
      "HAMUR_E0251 Hamur needs Bun 1.5.0 or newer; this is Bun 1.4.5. Run bun upgrade; see https://server.hamur.dev/errors/HAMUR_E0251",
    )
  })

  test("accepts the minimum and anything newer", () => {
    expect(bunRefusal(MIN_BUN)).toBeUndefined()
    expect(bunRefusal("1.5.0")).toBeUndefined()
    expect(bunRefusal("1.10.0")).toBeUndefined()
  })
})

describe("nodeRefusal", () => {
  test("names the major, the version in use and the page", () => {
    expect(nodeRefusal("24.24.0")?.message).toBe(
      "HAMUR_E2086 This server needs Node 26 or newer; this is Node 24.24.0; see https://server.hamur.dev/errors/HAMUR_E2086",
    )
  })

  test("accepts the minimum and anything newer", () => {
    expect(nodeRefusal(MIN_NODE)).toBeUndefined()
    expect(nodeRefusal("26.0.0")).toBeUndefined()
    expect(nodeRefusal("27.1.0")).toBeUndefined()
  })

  test("requireNode throws it as a function loads, and passes a runtime that states no Node version", () => {
    expect(() => requireNode("24.24.0")).toThrow("HAMUR_E2086 This server needs Node 26 or newer; this is Node 24.24.0")
    for (const version of ["26.0.0", undefined]) expect(() => requireNode(version)).not.toThrow()
  })
})

describe("the support table of the releases page", () => {
  const table = readFileSync(join(repository, "apps/web/content/16.5-releases.md"), "utf8")

  test("names the Bun minimum", () => {
    expect(table).toContain(`| Bun ≥ ${MIN_BUN} `)
  })

  test("names the Node minimum", () => {
    expect(table).toContain(`| Node ≥ ${MIN_NODE_MAJOR} `)
  })
})
