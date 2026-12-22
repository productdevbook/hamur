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
  expect(() => assertSerializable({ data }, "/shop")).not.toThrow()
  expect(() => assertSerializable({}, "/shop")).not.toThrow()
  expect(() => assertSerializable(undefined, "/shop")).not.toThrow()
})

test("a class instance names the page, its place in the data and its class", () => {
  expect(() => assertSerializable({ data: { home: { items: [{ price: new Money(1) }] } } }, "/shop")).toThrow(
    "HAMUR_E4712 @hamur/adapter-qwik: the data of /shop holds an instance of Money at data.home.items[0].price, which Qwik cannot serialize into the page; return plain objects, arrays, primitives, Date, URL, Map or Set from the loader or the handler",
  )
})

test("a function and a symbol are named by their kind", () => {
  expect(() => assertSerializable({ data: { run: () => 1 } }, "/a")).toThrow("holds a function at data.run")
  expect(() => assertSerializable({ data: { id: Symbol("x") } }, "/a")).toThrow("holds a symbol at data.id")
  expect(() => assertSerializable({ data: {}, reads: { home: { run: () => 1 } } }, "/a")).toThrow(
    "holds a function at reads.home.run",
  )
})
