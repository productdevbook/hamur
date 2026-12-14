import { afterEach, expect, test } from "bun:test"
import { authzModules, defineEntities, setAuthz, type EntitiesDefinition } from "./define.ts"

afterEach(() => setAuthz(undefined))

test("a definition with a key or a function it does not take is HAMUR_E2295", () => {
  const principal = () => null
  const wrong = [
    { principal, sources: {}, extra: 1 },
    { principal: "ada", sources: {} },
    { principal, sources: {}, links: "x" },
    { principal, sources: { Document: "x" } },
  ]
  for (const definition of wrong)
    expect(() => defineEntities(definition as unknown as EntitiesDefinition)).toThrow(/^HAMUR_E2295 /)
  expect(defineEntities({ principal, sources: {} })).toBeDefined()
})

test("authorization without policies is HAMUR_E2296", () => {
  expect(() => authzModules()).toThrow(/^HAMUR_E2296 authorization needs policies/)
})
