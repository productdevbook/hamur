import { afterEach, expect, test } from "bun:test"
import {
  authzModules,
  declaresAction,
  defineEntities,
  setAuthz,
  type AuthzSet,
  type EntitiesDefinition,
} from "./define.ts"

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

test("declaresAction answers whether the compiled policy set declares the action, and false without policies", async () => {
  expect(await declaresAction("doc:read")).toBe(false)
  const set = { actions: { "doc:read": { type: "Action", id: "doc:read", groups: [] } } } as unknown as AuthzSet
  setAuthz({
    engine: () => import("./check.ts"),
    policies: async () => ({ default: set }),
    entities: async () => ({ default: defineEntities({ principal: () => null, sources: {} }) }),
  })
  expect(await declaresAction("doc:read")).toBe(true)
  expect(await declaresAction("doc:write")).toBe(false)
  expect(await declaresAction("toString")).toBe(false)
})
