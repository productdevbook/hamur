import { afterEach, describe, expect, test } from "bun:test"
import { createFake, fakeSeed, seedOf } from "./fake.ts"

const original = process.env.HAMUR_FAKE_SEED

afterEach(() => {
  if (original === undefined) delete process.env.HAMUR_FAKE_SEED
  else process.env.HAMUR_FAKE_SEED = original
})

function sample(seed: number) {
  const fake = createFake(seed)
  return [
    fake.name(),
    fake.firstName(),
    fake.lastName(),
    fake.email(3),
    fake.word(),
    fake.words(4),
    fake.sentence(),
    fake.paragraph(),
    fake.int(1, 100),
    fake.float(0, 1),
    fake.bool(),
    fake.pick(["a", "b", "c"]),
    fake.date({ from: "2024-01-01", to: "2024-12-31" }).toISOString(),
    fake.uuid(),
    fake.slug(),
    fake.url(),
  ]
}

describe("fake", () => {
  test("the same seed gives the same values in the same order, another seed gives others", () => {
    expect(sample(1)).toEqual(sample(1))
    expect(sample(1)).not.toEqual(sample(2))
  })

  test("values have the shapes of their names", () => {
    const fake = createFake(7)
    expect(fake.name()).toMatch(/^\S+ \S+$/)
    expect(fake.email(12)).toMatch(/^[a-z]+12@example\.com$/)
    expect(fake.email()).toMatch(/^[a-z]+@example\.com$/)
    expect(fake.words(3).split(" ")).toHaveLength(3)
    expect(fake.sentence()).toMatch(/^[A-Z][a-z ]+\.$/)
    expect(fake.paragraph().split(". ").length).toBeGreaterThanOrEqual(3)
    expect(fake.uuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(fake.slug()).toMatch(/^[a-z]+-[a-z]+-[a-z]+$/)
    expect(fake.url()).toMatch(/^https:\/\/example\.com\/[a-z-]+$/)
  })

  test("int and float stay in their range, int reaches both ends, date stays between from and to", () => {
    const fake = createFake(3)
    const ints = Array.from({ length: 500 }, () => fake.int(-2, 2))
    expect(new Set(ints)).toEqual(new Set([-2, -1, 0, 1, 2]))
    for (const value of Array.from({ length: 200 }, () => fake.float(1.5, 2.5))) {
      expect(value).toBeGreaterThanOrEqual(1.5)
      expect(value).toBeLessThan(2.5)
    }
    const from = Date.UTC(2024, 0, 1)
    const to = Date.UTC(2024, 0, 2)
    for (const date of Array.from({ length: 200 }, () => fake.date({ from: new Date(from), to }))) {
      expect(date.getTime()).toBeGreaterThanOrEqual(from)
      expect(date.getTime()).toBeLessThanOrEqual(to)
    }
    expect(fake.int(5, 5)).toBe(5)
  })

  test("bool follows its probability and pick takes from the list", () => {
    const fake = createFake(5)
    expect(Array.from({ length: 50 }, () => fake.bool(0)).some(Boolean)).toBe(false)
    expect(Array.from({ length: 50 }, () => fake.bool(1)).every(Boolean)).toBe(true)
    const heads = Array.from({ length: 1000 }, () => fake.bool()).filter(Boolean).length
    expect(heads).toBeGreaterThan(400)
    expect(heads).toBeLessThan(600)
    expect(["x", "y"]).toContain(fake.pick(["x", "y"]))
  })

  test("email(n) is unique per n over many draws of the word", () => {
    const fake = createFake(1)
    const emails = Array.from({ length: 300 }, (_, i) => fake.email(i + 1))
    expect(new Set(emails).size).toBe(300)
  })

  test("a bad argument throws", () => {
    const fake = createFake(1)
    expect(() => fake.int(3, 1)).toThrow("fake.int min must not exceed max")
    expect(() => fake.int(1.5, 3)).toThrow("fake.int takes integers")
    expect(() => fake.pick([])).toThrow("fake.pick needs a non-empty list")
    expect(() => fake.words(0)).toThrow("fake.words k must be an integer from 1")
    expect(() => fake.float(2, 1)).toThrow("fake.float min must not exceed max")
    expect(() => fake.date({ from: "nope", to: "2024-01-01" })).toThrow("fake.date from is not a date")
    expect(() => fake.date({ from: "2024-02-01", to: "2024-01-01" })).toThrow("fake.date from must not be after to")
  })
})

describe("fakeSeed and seedOf", () => {
  test("HAMUR_FAKE_SEED is the seed, 1 without it, and a non-integer fails", () => {
    delete process.env.HAMUR_FAKE_SEED
    expect(fakeSeed()).toBe(1)
    process.env.HAMUR_FAKE_SEED = "42"
    expect(fakeSeed()).toBe(42)
    process.env.HAMUR_FAKE_SEED = "abc"
    expect(() => fakeSeed()).toThrow('HAMUR_FAKE_SEED must be an integer (got "abc")')
  })

  test("a key gives its own seed, the same one every time", () => {
    expect(seedOf(1, "default\0users")).toBe(seedOf(1, "default\0users"))
    expect(seedOf(1, "default\0users")).not.toBe(seedOf(1, "default\0posts"))
    expect(seedOf(1, "default\0users")).not.toBe(seedOf(2, "default\0users"))
  })
})
