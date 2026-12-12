import { expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { conformance, libraries, thirdParty } from "./suite.ts"

if (thirdParty !== undefined) conformance(thirdParty)

test.skipIf(thirdParty !== undefined)("at least one conformance fixture exists", () => {
  expect(libraries.length).toBeGreaterThan(0)
})

test.skipIf(thirdParty !== undefined)("every conformance fixture has its test file", () => {
  const missing = libraries.filter(
    (library) =>
      !["test", "slow.test"].some((suffix) => existsSync(join(import.meta.dir, `conformance-${library}.${suffix}.ts`))),
  )
  expect(missing).toEqual([])
})
