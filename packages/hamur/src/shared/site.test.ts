import { expect, test } from "bun:test"
import { resolveSite, type SiteBase } from "./site.ts"

const base: SiteBase = { env: "production", canonicalQuery: [], headDefaults: true }

test("a HAMUR_SITE_URL that is not an origin throws a coded error", () => {
  expect(() => resolveSite(base, { HAMUR_SITE_URL: "not a url" }, "bun")).toThrow(
    /^HAMUR_E2613 HAMUR_SITE_URL "not a url" must be an origin such as "https:\/\/example.com"/,
  )
})
