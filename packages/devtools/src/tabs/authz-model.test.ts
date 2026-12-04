import { expect, test } from "bun:test"
import type { DecisionRow } from "../server/authz.ts"
import { contextValue, KEPT_DECISIONS, mergeDecisions, uidText } from "./authz-model.ts"

const row = (seq: number) => ({ seq }) as DecisionRow

test("a push goes in front of the list newest first, a check already held is not added twice, and 200 are kept", () => {
  expect(mergeDecisions([row(3), row(2)], [row(3), row(4), row(5)]).map(({ seq }) => seq)).toEqual([5, 4, 3, 2])
  const many = Array.from({ length: KEPT_DECISIONS }, (_, index) => row(KEPT_DECISIONS - index))
  const merged = mergeDecisions(many, [row(201)])
  expect(merged).toHaveLength(KEPT_DECISIONS)
  expect(merged[0]!.seq).toBe(201)
  expect(merged.at(-1)!.seq).toBe(2)
})

test("an entity is written the way a policy writes it", () => {
  expect(uidText({ type: "App::User", id: 'a"b' })).toBe('App::User::"a\\"b"')
})

test("the context box is nothing when empty and a JSON object otherwise", () => {
  expect(contextValue("  ")).toBeUndefined()
  expect(contextValue('{ "ip": "1.2.3.4" }')).toEqual({ ip: "1.2.3.4" })
  expect(() => contextValue("[1]")).toThrow("The context must be a JSON object")
  expect(() => contextValue("{")).toThrow("The context must be JSON: ")
})
