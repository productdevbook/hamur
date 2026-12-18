import { expect, test } from "bun:test"
import { diagnostic } from "hamur/kit"
import { HAMUR_E7116 } from "../diagnostics/HAMUR_E7116.ts"
import { HAMUR_E7118 } from "../diagnostics/HAMUR_E7118.ts"
import { HAMUR_E7119 } from "../diagnostics/HAMUR_E7119.ts"
import type { HamurContext } from "hamur/kit"
import { inProcessDriver, isrProblem, tagIndexMount, tagIndexProblem, type TagIndexMount } from "./tag-index.ts"

const mount = (driver: string, encrypt = false): TagIndexMount => ({ driver, encrypt })

test.each(["vercel", "netlify", "cloudflare"])(
  "on %s only redis, planetscale and db are a shared tag index",
  (runtime) => {
    for (const driver of ["redis", "db", "planetscale"]) expect(tagIndexProblem(mount(driver), runtime)).toBeUndefined()
    for (const driver of ["memory", "fs", "sqlite", "s3", "cloudflare-kv", "overlay", "./drivers/mine.ts"]) {
      expect(tagIndexProblem(mount(driver), runtime)?.message).toBe(diagnostic(HAMUR_E7116, { driver }))
    }
  },
)

test("the refusal names the driver and an encrypt that makes redis or db not atomic", () => {
  expect(tagIndexProblem(mount("memory"), "vercel")?.message).toBe(
    diagnostic(
      {
        code: "HAMUR_E7116",
        message:
          '@hamur/cms needs storage "cache:tags" shared by every instance, with an atomic increment; mount it on redis, planetscale or dbStorage (got memory)',
      },
      {},
    ),
  )
  expect(tagIndexProblem(mount("redis", true), "cloudflare")?.message).toBe(
    diagnostic(HAMUR_E7116, { driver: "redis with encrypt" }),
  )
  expect(tagIndexProblem(mount("planetscale", true), "vercel")?.message).toBe(
    diagnostic(HAMUR_E7116, { driver: "planetscale with encrypt" }),
  )
})

const hamurOf = (storage: Record<string, object>) =>
  ({ options: { rootDir: "/app", storage } }) as unknown as HamurContext

test("a custom driver is named by its path from the app root or its package, not by an absolute file path", () => {
  const custom = (driver: string) => ({ driver, options: {}, presets: ["vercel"] })
  const driverOf = (driver: string) => tagIndexMount(hamurOf({ "cache:tags": custom(driver) }), "/db/driver.ts").driver
  expect(driverOf("/app/server/drivers/mine.ts")).toBe("./server/drivers/mine.ts")
  expect(driverOf("/shared/driver.ts")).toBe("../shared/driver.ts")
  expect(driverOf("upstash-driver")).toBe("upstash-driver")
  expect(driverOf("/db/driver.ts")).toBe("db")
  expect(
    tagIndexProblem(tagIndexMount(hamurOf({ cache: custom("/app/server/drivers/mine.ts") }), "/db/driver.ts"), "vercel")
      ?.message,
  ).toBe(diagnostic(HAMUR_E7116, { driver: "./server/drivers/mine.ts" }))
})

test.each(["bun", "node", "static", "aws-lambda", "node-middleware"])("%s is not refused", (runtime) => {
  expect(tagIndexProblem(mount("memory"), runtime)).toBeUndefined()
})

test("a memory tag index warns on bun and node only", () => {
  for (const runtime of ["bun", "node"]) {
    expect(inProcessDriver(mount("memory"), runtime, false)).toBe("memory")
    for (const driver of ["fs", "redis", "db", "planetscale", "sqlite", "s3"])
      expect(inProcessDriver(mount(driver), runtime, false)).toBeUndefined()
  }
  expect(inProcessDriver(mount("memory"), "vercel", false)).toBeUndefined()
})

test("server.pubsub carries a revalidation to the other processes, so a memory tag index does not warn", () => {
  for (const runtime of ["bun", "node"]) expect(inProcessDriver(mount("memory"), runtime, true)).toBeUndefined()
})

test("isr on vercel is refused whatever the tenants, by the first rule that sets it", () => {
  const rules = { "/": { swr: 60 }, "/blog/**": { isr: 60 }, "/docs/**": { isr: true } }
  for (const tenants of [false, true]) {
    expect(isrProblem(rules, "vercel", tenants)?.message).toBe(diagnostic(HAMUR_E7118, { pattern: '"/blog/**"' }))
  }
  expect(isrProblem(rules, "vercel", false)?.message).toBe(
    diagnostic(
      {
        code: "HAMUR_E7118",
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
        code: "HAMUR_E7119",
        message:
          'routeRules["/blog/**"] sets isr; with site.tenants the netlify preset\'s durable cache is not known to key on the host; use swr or cache',
      },
      {},
    ),
  )
  expect(isrProblem(rules, "netlify", true)?.message).toBe(diagnostic(HAMUR_E7119, { pattern: '"/blog/**"' }))
})

test("a rule list is read entry by entry, and an inactive isr is not a rule that sets it", () => {
  expect(isrProblem({ "/a": [{ swr: 1 }, { isr: 30, when: { has: [] } }] }, "vercel", false)?.message).toBe(
    diagnostic(HAMUR_E7118, { pattern: '"/a"' }),
  )
  expect(
    isrProblem({ "/a": { isr: false }, "/b": { isr: 0 }, "/c": { cache: { maxAge: 60 } } }, "vercel", true),
  ).toBeUndefined()
})

test.each(["bun", "node", "cloudflare", "static"])("isr on %s is not this check's", (preset) => {
  expect(isrProblem({ "/a": { isr: 60 } }, preset, true)).toBeUndefined()
})
