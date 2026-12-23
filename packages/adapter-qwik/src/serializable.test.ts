import { expect, test } from "bun:test"
import { assertSerializable } from "./serializable.ts"

class Money {
  constructor(readonly cents: number) {}
}

test("plain data, Date, URL, Map and nested arrays pass, and so does a payload with no data", () => {
  const data = {
    home: {
      items: [{ n: 1, s: "a", b: true, big: 1n, none: null, gone: undefined }],
      at: new Date(),
      to: new URL("https://a.b"),
    },
    seen: new Map([["a", 1]]),
  }
  expect(() => assertSerializable({ reads: data }, "/shop")).not.toThrow()
  expect(() => assertSerializable({}, "/shop")).not.toThrow()
  expect(() => assertSerializable(undefined, "/shop")).not.toThrow()
})

test("a class instance names the page, its place in the data and its class", () => {
  expect(() => assertSerializable({ reads: { home: { items: [{ price: new Money(1) }] } } }, "/shop")).toThrow(
    "HAMUR_E4712 @hamur/adapter-qwik: the data of /shop holds an instance of Money at reads.home.items[0].price, which Qwik cannot serialize into the page; return plain objects, arrays, primitives, Date, URL, Map or Set from the handler",
  )
})

test("a function and a symbol are named by their kind", () => {
  expect(() => assertSerializable({ reads: { run: () => 1 } }, "/a")).toThrow("holds a function at reads.run")
  expect(() => assertSerializable({ reads: { id: Symbol("x") } }, "/a")).toThrow("holds a symbol at reads.id")
  expect(() => assertSerializable({ reads: { home: { run: () => 1 } } }, "/a")).toThrow(
    "holds a function at reads.home.run",
  )
})
