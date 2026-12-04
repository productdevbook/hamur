import { expect, test } from "bun:test"
import { defineRouteMiddleware, type PageMeta } from "./index.ts"

test("hamur/app exports the PageMeta type that a page's meta export satisfies", () => {
  const auth = defineRouteMiddleware(() => undefined)
  const meta = { layout: "admin", middleware: [auth], ssr: true } satisfies PageMeta
  // @ts-expect-error layout is a layout name or false
  const wrong: PageMeta = { layout: true }
  const keyNotInType: unknown extends PageMeta["key" | "name"] ? true : false = true
  expect(keyNotInType).toBe(true)
  expect(meta.layout).toBe("admin")
  expect(wrong.layout as unknown).toBe(true)
})

test("PageMeta.middleware is a Middleware or an array of them; a name is a type error", () => {
  const auth = defineRouteMiddleware((to) => (to.path === "/" ? undefined : false))
  const metas = [{ middleware: auth } satisfies PageMeta, { middleware: [auth, auth] } satisfies PageMeta]
  // @ts-expect-error a number is not a middleware
  const wrong = { middleware: 3 } satisfies PageMeta
  // @ts-expect-error a name is not a middleware; import the function
  const named = { middleware: "auth" } satisfies PageMeta
  // @ts-expect-error a name in the array is not a middleware either
  const listed = { middleware: ["auth", auth] } satisfies PageMeta
  expect(metas).toHaveLength(2)
  expect(wrong.middleware).toBe(3)
  expect([named.middleware, listed.middleware[0]]).toEqual(["auth", "auth"])
})

test("PageMeta.head takes a HeadInput", () => {
  const meta = {
    head: { htmlAttrs: { lang: "tr" }, titleTemplate: (title?: string) => `${title} | x` },
  } satisfies PageMeta
  // @ts-expect-error a string is not a HeadInput
  const wrong: PageMeta = { head: "tr" }
  expect(meta.head.htmlAttrs.lang).toBe("tr")
  expect(wrong.head as unknown).toBe("tr")
})
