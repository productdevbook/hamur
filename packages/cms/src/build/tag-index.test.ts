import { expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { HAMUR_E7115 } from "../diagnostics/HAMUR_E7115.ts"
import { HAMUR_E7117 } from "../diagnostics/HAMUR_E7117.ts"
import { HAMUR_E7118 } from "../diagnostics/HAMUR_E7118.ts"
import { inProcessDriver, isrProblem, tagIndexProblem, type TagIndexMount } from "./tag-index.ts"

const mount = (driver: string, encrypt = false): TagIndexMount => ({ driver, encrypt })

test.each(["vercel", "netlify", "cloudflare"])("on %s only redis and db are a shared tag index", (runtime) => {
  for (const driver of ["redis", "db"]) expect(tagIndexProblem(mount(driver), runtime)).toBeUndefined()
  for (const driver of ["memory", "fs", "sqlite", "s3", "cloudflare-kv", "overlay", "./drivers/mine.ts"]) {
    expect(tagIndexProblem(mount(driver), runtime)?.message).toBe(diagnostic(HAMUR_E7115, { driver }))
  }
})

test("the refusal names the driver and an encrypt that makes redis or db not atomic", () => {
  expect(tagIndexProblem(mount("memory"), "vercel")?.message).toBe(
    diagnostic(
      {
        code: "HAMUR_E7115",
        message:
          '@hamur/cms needs storage "cache:tags" shared by every instance, with an atomic increment; mount it on redis or dbStorage (got memory)',
      },
      {},
    ),
  )
  expect(tagIndexProblem(mount("redis", true), "cloudflare")?.message).toBe(
    diagnostic(HAMUR_E7115, { driver: "redis with encrypt" }),
  )
})

test.each(["bun", "node", "static", "aws-lambda", "node-middleware"])("%s is not refused", (runtime) => {
  expect(tagIndexProblem(mount("memory"), runtime)).toBeUndefined()
})

test("a tag index in one process warns on bun and node only", () => {
  for (const runtime of ["bun", "node"]) {
    expect(inProcessDriver(mount("memory"), runtime)).toBe("memory")
    expect(inProcessDriver(mount("fs"), runtime)).toBe("fs")
    for (const driver of ["redis", "db", "sqlite", "s3"])
      expect(inProcessDriver(mount(driver), runtime)).toBeUndefined()
  }
  expect(inProcessDriver(mount("memory"), "vercel")).toBeUndefined()
})

test("isr on vercel is refused whatever the tenants, by the first rule that sets it", () => {
  const rules = { "/": { swr: 60 }, "/blog/**": { isr: 60 }, "/docs/**": { isr: true } }
  for (const tenants of [false, true]) {
    expect(isrProblem(rules, "vercel", tenants)?.message).toBe(diagnostic(HAMUR_E7117, { pattern: '"/blog/**"' }))
  }
  expect(isrProblem(rules, "vercel", false)?.message).toBe(
    diagnostic(
      {
        code: "HAMUR_E7117",
        message:
          'routeRules["/blog/**"] sets isr, which the vercel preset keeps in its CDN by path and @hamur/cms cannot purge; use swr or cache',
      },
      {},
    ),
  )
})

test("isr on netlify is refused with tenants only", () => {
  const rules = { "/blog/**": { isr: 300 } }
  expect(isrProblem(rules, "netlify", false)).toBeUndefined()
  expect(isrProblem(rules, "netlify", true)?.message).toBe(
    diagnostic(
      {
        code: "HAMUR_E7118",
        message:
          'routeRules["/blog/**"] sets isr; with site.tenants the netlify preset\'s durable cache is not known to key on the host; use swr or cache',
      },
      {},
    ),
  )
  expect(isrProblem(rules, "netlify", true)?.message).toBe(diagnostic(HAMUR_E7118, { pattern: '"/blog/**"' }))
})

test("a rule list is read entry by entry, and an inactive isr is not a rule that sets it", () => {
  expect(isrProblem({ "/a": [{ swr: 1 }, { isr: 30, when: { has: [] } }] }, "vercel", false)?.message).toBe(
    diagnostic(HAMUR_E7117, { pattern: '"/a"' }),
  )
  expect(
    isrProblem({ "/a": { isr: false }, "/b": { isr: 0 }, "/c": { cache: { maxAge: 60 } } }, "vercel", true),
  ).toBeUndefined()
})

test.each(["bun", "node", "cloudflare", "static"])("isr on %s is not this check's", (preset) => {
  expect(isrProblem({ "/a": { isr: 60 } }, preset, true)).toBeUndefined()
})
