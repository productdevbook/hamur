import { expect, test } from "bun:test"
import { corsRuleProblems } from "./route-rule-checks.ts"

test("a cors option that makes the plan throw a plain error is a problem line under the rule's path", () => {
  const [line, ...rest] = corsRuleProblems('routeRules["/a"].cors', { methods: 5 })
  expect(rest).toEqual([])
  expect(line).toStartWith('routeRules["/a"].cors: ')
})

test("a coded cors problem keeps its text without the handleCors prefix", () => {
  expect(corsRuleProblems('routeRules["/a"].cors', { maxAge: -1 })).toEqual([
    'routeRules["/a"].cors: maxAge must be a non-negative integer of seconds',
  ])
})
