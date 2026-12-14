import { expect, test } from "bun:test"
import { foldFeatures } from "./features.ts"

const flags = new Set(["BETA"])

test("feature() of bun:bundle folds to true for a listed flag and false for any other, and the import goes", () => {
  const code = `import { feature } from "bun:bundle";\nif (feature("BETA")) a();\nif (feature('DEBUG')) b();\n`
  expect(foldFeatures(code, flags, false)).toBe(`\nif (true) a();\nif (false) b();\n`)
})

test("an aliased import folds under its local name; a string or comment naming the call stays", () => {
  const code = `import { feature as flag } from "bun:bundle";\nconst x = "flag(\\"BETA\\")"; // flag("BETA")\nexport const on = flag("BETA");\n`
  const folded = foldFeatures(code, flags, false)!
  expect(folded).toContain(`export const on = true;`)
  expect(folded).toContain(`"flag(\\"BETA\\")"; // flag("BETA")`)
})

test("a module without the import is not changed, a computed flag fails", () => {
  expect(foldFeatures(`export const a = feature("BETA");`, flags, false)).toBeUndefined()
  expect(() => foldFeatures(`import { feature } from "bun:bundle";\nfeature(name);`, flags, false)).toThrow(
    `HAMUR_E1387 feature() takes one string literal, the name of a flag (got feature(name))`,
  )
})
