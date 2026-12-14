import { expect, test } from "bun:test"
import { formToObject } from "./form.ts"

const formOf = (entries: Array<[string, string | File]>) => {
  const form = new FormData()
  for (const [name, value] of entries) form.append(name, value)
  return form
}

const file = new File(["hi"], "a.txt", { type: "text/plain" })

const table: Array<[label: string, entries: Array<[string, string | File]>, expected: Record<string, unknown>]> = [
  ["a.b nests", [["a.b", "1"]], { a: { b: "1" } }],
  [
    "a[0] and a[1] give an array",
    [
      ["a[0]", "x"],
      ["a[1]", "y"],
    ],
    { a: ["x", "y"] },
  ],
  ["a[0].b nests in an array", [["a[0].b", "1"]], { a: [{ b: "1" }] }],
  [
    "a repeated name gives an array",
    [
      ["tag", "a"],
      ["tag", "b"],
    ],
    { tag: ["a", "b"] },
  ],
  ["one occurrence stays a string", [["tag", "a"]], { tag: "a" }],
  ["n: gives a number", [["n:qty", "2"]], { qty: 2 }],
  ["n: on a non-number gives NaN", [["n:qty", "two"]], { qty: NaN }],
  ["b:agree=on is true", [["b:agree", "on"]], { agree: true }],
  ["b:agree=true is true", [["b:agree", "true"]], { agree: true }],
  ["b:agree=no is false", [["b:agree", "no"]], { agree: false }],
  ["an empty value is undefined", [["title", ""]], { title: undefined }],
  ["an empty value is undefined before a prefix", [["n:qty", ""]], { qty: undefined }],
  ["a File part stays the File", [["avatar", file]], { avatar: file }],
  ["a[999] is the last index", [["a[999]", "x"]], { a: Object.assign(new Array(999), { 999: "x" }) }],
]

for (const [label, entries, expected] of table) {
  test(`formToObject: ${label}`, () => {
    expect(formToObject(formOf(entries))).toEqual(expected)
  })
}

test("formToObject: an index of 1000 or more answers 400", () => {
  expect(() => formToObject(formOf([["a[1000]", "x"]]))).toThrow(`Form field index too large in "a[1000]"`)
  try {
    formToObject(formOf([["a[1000]", "x"]]))
  } catch (error) {
    expect((error as { status: number }).status).toBe(400)
  }
})

test("formToObject: a field that names the length of a list answers 400", () => {
  for (const entries of [
    [
      ["a[0]", "x"],
      ["a.length", "2"],
    ],
    [
      ["a[0]", "x"],
      ["a[length].b", "2"],
    ],
  ] satisfies Array<Array<[string, string]>>) {
    expect(() => formToObject(formOf(entries))).toThrow("sets the length of a list")
    try {
      formToObject(formOf(entries))
    } catch (error) {
      expect((error as { status: number }).status).toBe(400)
    }
  }
})

test("formToObject: a key of digits after a dot on a list is an index, with the limit of a[n]", () => {
  expect(
    formToObject(
      formOf([
        ["a[0]", "x"],
        ["a.1", "y"],
      ]),
    ),
  ).toEqual({ a: ["x", "y"] })
  for (const key of ["1000", "4294967294"]) {
    const entries: Array<[string, string]> = [
      ["a[0]", "x"],
      [`a.${key}`, "y"],
    ]
    expect(() => formToObject(formOf(entries))).toThrow(`Form field index too large in "a.${key}"`)
    try {
      formToObject(formOf(entries))
    } catch (error) {
      expect((error as { status: number }).status).toBe(400)
    }
  }
  expect(formToObject(formOf([["a.1000", "x"]]))).toEqual({ a: { "1000": "x" } })
})

test("formToObject: a path of more than 126 keys answers 400, so a value stays within 128 levels", () => {
  const within = `a${".a".repeat(125)}`
  let value: unknown = formToObject(
    formOf([
      [within, "x"],
      [within, "y"],
    ]),
  )
  let depth = 0
  while (typeof value === "object" && value !== null) {
    depth++
    value = Array.isArray(value) ? value[0] : (value as Record<string, unknown>).a
  }
  expect(depth).toBe(127)
  for (const name of [`${within}.a`, `a${".a".repeat(10_000)}`]) {
    try {
      formToObject(formOf([[name, "x"]]))
      throw new Error("no throw")
    } catch (error) {
      expect([
        (error as { status: number }).status,
        (error as Error).message.endsWith("nests deeper than 128"),
      ]).toEqual([400, true])
    }
  }
})

test("formToObject: a repeated name whose list a later field replaced starts again from what is there", () => {
  const value = formToObject(
    formOf([
      ["a.b", "1"],
      ["a.b", "2"],
      ["a", "3"],
      ["a.b", "4"],
    ]),
  )
  expect(value).toEqual({ a: { b: ["4"] } })
})

test("formToObject: __proto__ and constructor are own data, not the prototype", () => {
  const value = formToObject(
    formOf([
      ["__proto__.polluted", "1"],
      ["constructor", "x"],
    ]),
  )
  expect(Object.keys(value)).toEqual(["__proto__", "constructor"])
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  expect(Object.getPrototypeOf(value)).toBe(Object.prototype)
})
