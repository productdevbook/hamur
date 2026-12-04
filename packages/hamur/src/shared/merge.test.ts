import { expect, test } from "bun:test"
import { merge } from "./merge.ts"

test("later sources win; the first argument has the highest priority", () => {
  expect(merge({ a: 1 }, { a: 2, b: 2 })).toEqual({ a: 1, b: 2 })
})

test("plain objects merge recursively", () => {
  expect(merge({ a: { x: 1 } }, { a: { y: 2 }, b: 1 })).toEqual({ a: { x: 1, y: 2 }, b: 1 })
})

test("arrays replace", () => {
  expect(merge({ a: [1] }, { a: [2, 3] })).toEqual({ a: [1] })
})

test("undefined does not override", () => {
  expect(merge({ a: undefined, b: 1 }, { a: 2, b: 3 })).toEqual({ a: 2, b: 1 })
})

test("null overrides", () => {
  expect(merge({ a: null }, { a: 2 })).toEqual({ a: null })
})

test("class instances and functions are taken as values", () => {
  class Box {
    n = 1
  }
  const box = new Box()
  const fn = () => 1
  const result = merge<any>({ box, fn }, { box: { n: 2, m: 3 }, fn: { x: 1 } })
  expect(result.box).toBe(box)
  expect(result.fn).toBe(fn)
})

test("inputs are not mutated", () => {
  const a = { n: { x: 1 } }
  const b = { n: { y: 2 } }
  merge(a, b)
  expect(a).toEqual({ n: { x: 1 } })
  expect(b).toEqual({ n: { y: 2 } })
})

test("prototype-pollution keys are ignored", () => {
  const evil = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"ok":1}')
  const result = merge<any>({}, evil)
  expect(result.ok).toBe(1)
  expect(({} as any).polluted).toBeUndefined()
  expect(Object.keys(result)).toEqual(["ok"])
  const nested = merge<any>({ a: JSON.parse('{"__proto__":{"polluted":true}}') })
  expect(({} as any).polluted).toBeUndefined()
  expect(Object.keys(nested.a)).toEqual([])
})
