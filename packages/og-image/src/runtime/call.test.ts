import { expect, test } from "bun:test"
import { createAppContext, createHead, createState } from "hamur/adapter"
import type { HamurEvent } from "hamur/server"
import { appOfCall, bindServerSide, OG_STATE, recordCall, stateSeo, type OgImageState } from "./call.ts"

const appOf = (server: boolean) =>
  createAppContext({
    state: createState(),
    config: {} as never,
    head: createHead(),
    ...(server ? { event: {} as HamurEvent } : {}),
  })

test("a call outside an app throws HAMUR_E6111", () => {
  expect(() =>
    appOfCall(() => {
      throw new Error("no app")
    }),
  ).toThrow(expect.objectContaining({ code: "HAMUR_E6111" }))
})

test("on the server a call is handed to the module's side and writes no tag itself", () => {
  const app = appOf(true)
  const calls: unknown[] = []
  bindServerSide(app, { record: (input) => void calls.push(input) })
  expect(recordCall(app, { template: "Post" })).toBe(true)
  expect(recordCall(app, undefined)).toBe(true)
  expect(calls).toEqual([{ template: "Post" }, {}])
})

test("on the client the state's tags apply to the page the server rendered and to no other", () => {
  const app = appOf(false)
  const seo = { ogImage: { url: "/_hamur/og/blog/a.00000000.png" }, twitterCard: "summary_large_image" }
  app.state.set(OG_STATE, { path: "/blog/a", seo } satisfies OgImageState)
  expect(recordCall(app, { template: "Post" })).toBe(false)
  expect(stateSeo(app, "/blog/a")).toEqual(seo)
  expect(stateSeo(app, "/blog/b")).toEqual({})
  expect(stateSeo(appOf(false), "/blog/a")).toEqual({})
})
