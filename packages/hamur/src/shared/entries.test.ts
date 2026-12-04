import { expect, test } from "bun:test"
import { toRecord } from "./entries.ts"

const fastest = (run: () => void) => {
  let best = Infinity
  for (let i = 0; i < 7; i++) {
    const start = performance.now()
    run()
    best = Math.min(best, performance.now() - start)
  }
  return best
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
  // Ten small runs do the work of one large run, so the ratio is about 1 when linear and about 10 when quadratic, and the timer noise on a sub-millisecond run cancels.
  const ratio =
    fastest(() => toRecord(large)) /
    fastest(() => {
      for (let i = 0; i < 10; i++) toRecord(small)
    })
  expect(ratio).toBeLessThan(4)
})
