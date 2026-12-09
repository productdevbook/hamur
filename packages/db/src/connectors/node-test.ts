import assert from "node:assert/strict"
import { after, before, describe as nodeDescribe, test } from "node:test"

/** The part of `bun:test` that `suite.ts` calls, on `node:test` and `node:assert`, so the connector suite runs under real `node`. */
type Expected = string | Error | undefined

const matches = (expected: Expected) => (error: unknown) => {
  const message = (error as Error | undefined)?.message ?? ""
  if (expected === undefined) return true
  if (typeof expected === "string") return message.includes(expected)
  return (error as Error).constructor === expected.constructor && message === expected.message
}

export function expect(actual: unknown) {
  return {
    toBe: (expected: unknown) => assert.equal(actual, expected),
    toEqual: (expected: unknown) => assert.deepEqual(actual, expected),
    toBeUndefined: () => assert.equal(actual, undefined),
    toStartWith: (expected: string) =>
      assert.ok(String(actual).startsWith(expected), `${String(actual)} starts with ${expected}`),
    toThrow: (expected?: Expected) => assert.throws(actual as () => unknown, matches(expected)),
    rejects: {
      toThrow: (expected?: Expected) => assert.rejects(actual as Promise<unknown>, matches(expected)),
      toBe: (expected: unknown) => assert.rejects(actual as Promise<unknown>, (error) => error === expected),
    },
  }
}

export const describe = Object.assign((name: string, fn: () => void) => nodeDescribe(name, fn), {
  skipIf: (skip: boolean) => (name: string, fn: () => void) => nodeDescribe(name, { skip }, fn),
})

export { after as afterAll, before as beforeAll, test }
