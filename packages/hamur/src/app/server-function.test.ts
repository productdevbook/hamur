import { describe, expect, test } from "bun:test"
import { asyncDataArguments } from "./server-function.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const handler = (() => 1) as () => number
Object.defineProperty(handler, Symbol.for("hamur.function"), { value: true })
const fetcher = async () => 1

describe("asyncDataArguments", () => {
  test("a string key, a getter key and a handler pass through as written", () => {
    const getter = () => "k"
    expect(asyncDataArguments("useAsyncData", ["k", fetcher, { lazy: true }])).toEqual(["k", fetcher, { lazy: true }])
    expect(asyncDataArguments("useAsyncData", [getter, fetcher])).toEqual([getter, fetcher, undefined])
    expect(asyncDataArguments("useAsyncData", [handler, { id: 1 }])).toEqual([handler, { id: 1 }, undefined])
    expect(asyncDataArguments("useAsyncData", [handler, undefined, { lazy: true }])).toEqual([
      handler,
      undefined,
      { lazy: true },
    ])
  })

  test("a key of the library, such as a Vue ref, is a key only when the adapter names it", () => {
    const ref = { __v_isRef: true }
    const isRef = (value: unknown) => (value as { __v_isRef?: boolean } | null)?.__v_isRef === true
    expect(asyncDataArguments("useAsyncData", [ref, fetcher], isRef)).toEqual([ref, fetcher, undefined])
    expect(() => asyncDataArguments("useAsyncData", [ref, fetcher])).toThrow("useAsyncData() needs a key")
  })

  test("a plain function without a key throws, named for the function", () => {
    expect(() => asyncDataArguments("useAsyncData", [fetcher])).toThrow(
      diagnostic(
        "HAMUR_E3066",
        'useAsyncData() needs a key when its first argument is not a handler: useAsyncData("name", fn)',
      ),
    )
    expect(() => asyncDataArguments("useAsyncData", [fetcher, { lazy: true }])).toThrow(
      diagnostic(
        "HAMUR_E3066",
        'useAsyncData() needs a key when its first argument is not a handler: useAsyncData("name", fn)',
      ),
    )
    expect(() => asyncDataArguments("useLazyAsyncData", [fetcher])).toThrow(
      diagnostic(
        "HAMUR_E3066",
        'useLazyAsyncData() needs a key when its first argument is not a handler: useLazyAsyncData("name", fn)',
      ),
    )
  })
})
