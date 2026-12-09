import { expect, test } from "bun:test"
import type { AppContext } from "./app.ts"
import { createHead } from "./head.ts"
import { createRouterApi } from "./router-api.ts"
import { useResponseHeader } from "./response.ts"
import { defineSearchCodec } from "./search-codec.ts"
import { serverOnly } from "./sides.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

test("head.apply() on a head made without a document fails with its code", () => {
  expect(() => createHead().apply()).toThrow(
    diagnostic("HAMUR_E3027", "head.apply() needs a document: pass createHead({ document })"),
  )
})

test("a serverOnly function called outside the server fails with its code", () => {
  expect(() => serverOnly(() => 1)()).toThrow(diagnostic("HAMUR_E3055", "serverOnly() function called in the browser"))
})

test("clearing the set-cookie response header fails with its code", () => {
  const app = { event: { response: { headers: new Headers() } } } as unknown as AppContext
  expect(() => useResponseHeader(app, "set-cookie").set(undefined)).toThrow(
    expect.objectContaining({ code: "HAMUR_E3056" }),
  )
})

test("navigate({ query }) with no page on screen rejects with its code", async () => {
  const router = createRouterApi({ navigator: { navigate: async () => {} } })
  await expect(router.navigate({ query: () => ({}) })).rejects.toThrow(
    diagnostic("HAMUR_E3059", "navigate({ query }) needs a page on screen"),
  )
})

test("defineSearchCodec without parse and stringify fails with its code", () => {
  expect(() => defineSearchCodec({} as never)).toThrow(
    diagnostic("HAMUR_E3064", "defineSearchCodec needs { parse(search), stringify(value) }"),
  )
})
