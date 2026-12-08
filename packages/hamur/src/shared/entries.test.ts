import { expect, test } from "bun:test"
import { toRecord } from "./entries.ts"

const stepsOf = (run: () => void) => {
  const proto = Array.prototype as unknown as Record<PropertyKey, (...args: unknown[]) => unknown>
  const { push, [Symbol.iterator]: values } = proto
  const { defineProperty } = Object
  let steps = 0
  proto.push = function (this: unknown[], ...items: unknown[]) {
    steps += items.length
    return push!.apply(this, items)
  }
  proto[Symbol.iterator] = function (this: unknown[]) {
    const inner = values!.call(this) as Iterator<unknown>
    return {
      next: () => {
        steps++
        return inner.next()
      },
      [Symbol.iterator]() {
        return this
      },
    }
  }
  Object.defineProperty = ((...args: Parameters<typeof defineProperty>) => {
    steps++
    return defineProperty(...args)
  }) as typeof defineProperty
  try {
    run()
  } finally {
    proto.push = push!
    proto[Symbol.iterator] = values!
    Object.defineProperty = defineProperty
  }
  return steps
}

test("a name seen once is a value, twice an array, in entry order", () => {
  expect(
    toRecord([
      ["a", "1"],
      ["b", "2"],
      ["a", "3"],
      ["c", ""],
      ["a", "4"],
      ["b", "5"],
    ]),
  ).toEqual({ a: ["1", "3", "4"], b: ["2", "5"], c: "" })
  expect(
    Object.keys(
      toRecord([
        ["z", "1"],
        ["a", "2"],
        ["z", "3"],
      ]),
    ),
  ).toEqual(["z", "a"])
})

test("__proto__, constructor and toString are own data properties", () => {
  const record = toRecord([
    ["__proto__", "a"],
    ["constructor", "b"],
    ["toString", "c"],
    ["__proto__", "d"],
  ])
  expect(Object.getOwnPropertyDescriptor(record, "__proto__")).toMatchObject({
    value: ["a", "d"],
    enumerable: true,
    writable: true,
    configurable: true,
  })
  expect(record.constructor as unknown).toBe("b")
  expect(record.toString as unknown).toBe("c")
  expect(Object.getPrototypeOf(record)).toBe(Object.prototype)
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
})

test("a value that is itself an array stays one value until the name repeats", () => {
  const first: unknown[] = [1]
  expect(toRecord<unknown>([["a", first]]).a).toBe(first)
  expect(
    toRecord<unknown>([
      ["a", first],
      ["a", 2],
    ]).a,
  ).toEqual([first, 2])
  expect(first).toEqual([1])
})

test("one name repeated 200 000 times is linear", () => {
  const entries = (count: number): [string, string][] => Array.from({ length: count }, (_, i) => ["a", String(i)])
  const small = entries(20_000)
  const large = entries(200_000)
  expect((toRecord(large).a as string[]).length).toBe(200_000)
  const ratio = stepsOf(() => toRecord(large)) / stepsOf(() => toRecord(small))
  expect(ratio).toBeLessThan(11)
})
