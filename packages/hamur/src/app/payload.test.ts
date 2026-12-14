import { afterEach, expect, spyOn, test } from "bun:test"
import { createAppContext, type AppContext } from "./app.ts"
import { createHead } from "./head.ts"
import { createState } from "./state.ts"
import { definePayloadReducer, definePayloadReviver, payloadTypesOf, warnMissingReviver } from "./payload.ts"
import { parse, setTransport, stringify } from "../shared/serialize.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"

const appContext = (): AppContext =>
  createAppContext({ state: createState(), config: { public: {} }, head: createHead() })

class Money {
  constructor(
    readonly cents: number,
    readonly currency: string,
  ) {}
}

afterEach(() => setTransport([]))

test("definePayloadReducer and definePayloadReviver register on the app context the serializer of its page reads", () => {
  const app = appContext()
  definePayloadReducer(app, "Money", (value) => value instanceof Money && { c: value.cents, a: value.currency })
  definePayloadReviver(app, "Money", (data: { c: number; a: string }) => new Money(data.c, data.a))
  const types = payloadTypesOf(app)
  const text = stringify({ price: new Money(3, "EUR") }, "payload", undefined, types)
  expect(JSON.parse(text)).toEqual({ price: ["$P", "Money", { c: 3, a: "EUR" }] })
  expect((parse(text, undefined, types) as { price: Money }).price).toBeInstanceOf(Money)
  expect(() => stringify({ price: new Money(3, "EUR") }, "payload", undefined, payloadTypesOf(appContext()))).toThrow(
    "Cannot serialize an instance of Money at payload.price",
  )
})

test("a name registered twice, or already in #hamur/transport, throws; a bad name throws a TypeError", () => {
  const app = appContext()
  definePayloadReducer(app, "Money", () => false)
  expect(() => definePayloadReducer(app, "Money", () => false)).toThrow(
    diagnostic("HAMUR_E3047", 'payload type "Money" is already registered'),
  )
  definePayloadReviver(app, "Money", (data) => data)
  expect(() => definePayloadReviver(app, "Money", (data) => data)).toThrow(
    diagnostic("HAMUR_E3047", 'payload type "Money" is already registered'),
  )
  setTransport([["app/transport.ts", { Decimal: { encode: () => false, decode: (data) => data } }]])
  expect(() => definePayloadReducer(appContext(), "Decimal", () => false)).toThrow(
    diagnostic("HAMUR_E3047", 'payload type "Decimal" is already registered'),
  )
  expect(() => definePayloadReviver(appContext(), "Decimal", (data) => data)).toThrow(
    diagnostic("HAMUR_E3047", 'payload type "Decimal" is already registered'),
  )
  expect(() => definePayloadReducer(app, "x y", () => false)).toThrow(
    new DiagnosticError("HAMUR_E2479", 'payload type name "x y" must match /^[A-Za-z_$][\\w$]*$/'),
  )
  expect(() => definePayloadReviver(app, "__proto__!", (data) => data)).toThrow(DiagnosticError)
})

test("a payload type registered without a function fails with its code", () => {
  expect(() => definePayloadReducer(appContext(), "Fn", "x" as never)).toThrow(
    diagnostic("HAMUR_E3048", 'payload type "Fn" needs a function'),
  )
})

test("the dev client's missing-reviver note is logged once per name", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    warnMissingReviver("Ledger")
    warnMissingReviver("Ledger")
    expect(warn.mock.calls).toEqual([
      ["[hamur] " + diagnostic("HAMUR_W3008", 'payload type "Ledger" has no reviver; the value stays plain data')],
    ])
  } finally {
    warn.mockRestore()
  }
})
