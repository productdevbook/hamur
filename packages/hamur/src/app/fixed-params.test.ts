import { afterEach, expect, test } from "bun:test"
import { isListed } from "../shared/fixed-params.ts"
import { createFixedSource, DEV_PARAMS_ID, fixedParamsURL } from "./fixed-params.ts"
import { refuseUnlisted, type LazyRoute } from "./routes.ts"

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

const route = (name: string, path: string, fixedParams = true): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
  ...(fixedParams ? { fixedParams: true as const } : {}),
})
const match = (chain: LazyRoute[], params: Record<string, string | string[]>) => ({ chain, params, path: "/blog/c" })

test("the params file sits below buildAssetsDir and the params hash", () => {
  expect(fixedParamsURL("/", "/_hamur/", "b1", "blog-slug")).toBe("/_hamur/params/b1/blog-slug.json")
  expect(fixedParamsURL("/app/", "assets", "b 1", "blog-slug")).toBe("/app/assets/params/b%201/blog-slug.json")
  expect(fixedParamsURL("/", "/", "b1", "x")).toBe("/params/b1/x.json")
})

test("a set is listed by its values in the order of names; an optional param left out and an empty catch-all are one value", () => {
  const fixed = {
    names: ["shop", "path"],
    sets: [
      ["x", ["a", "b"]],
      ["y", null],
    ],
  }
  expect(isListed(fixed, { shop: "x", path: ["a", "b"] })).toBe(true)
  expect(isListed(fixed, { shop: "x", path: ["a"] })).toBe(false)
  expect(isListed(fixed, { shop: "y" })).toBe(true)
  expect(isListed(fixed, { shop: "y", path: [] })).toBe(true)
  expect(isListed(fixed, { shop: "z" })).toBe(false)
})

test("the source reads a flagged route's file once, none for an unflagged one, and reads again after a failure", async () => {
  const asked: string[] = []
  let status = 500
  globalThis.fetch = (async (input: string) => {
    asked.push(String(input))
    return status === 200 ? Response.json({ names: ["slug"], sets: [["a"]] }) : new Response("", { status })
  }) as unknown as typeof fetch
  const source = createFixedSource("/", "/_hamur/", "b1")
  expect(source(route("about", "/about", false))).toBeUndefined()
  await expect(source(route("blog-slug", "/blog/:slug"))).rejects.toThrow("answered 500")
  status = 200
  expect(await source(route("blog-slug", "/blog/:slug"))).toEqual({ names: ["slug"], sets: [["a"]] })
  await source(route("blog-slug", "/blog/:slug"))
  expect(asked).toEqual(["/_hamur/params/b1/blog-slug.json", "/_hamur/params/b1/blog-slug.json"])
  expect(createFixedSource("/", "/_hamur/", undefined)(route("blog-slug", "/blog/:slug"))).toBeUndefined()
})

test("in hamur dev every navigation reads the file again", async () => {
  const asked: string[] = []
  globalThis.fetch = (async (input: string) => {
    asked.push(String(input))
    return Response.json({ names: ["slug"], sets: [[`${asked.length}`]] })
  }) as unknown as typeof fetch
  const source = createFixedSource("/", "/_hamur/", DEV_PARAMS_ID)
  const blog = route("blog-slug", "/blog/:slug")
  expect(await source(blog)).toEqual({ names: ["slug"], sets: [["1"]] })
  expect(await source(blog)).toEqual({ names: ["slug"], sets: [["2"]] })
  expect(asked).toEqual(["/_hamur/params/dev/blog-slug.json", "/_hamur/params/dev/blog-slug.json"])
})

test("an unlisted value is a 404 that the route's boundary takes, else it is thrown; a listed value passes", async () => {
  const blog = route("blog-slug", "/blog/:slug")
  const source = () => ({ names: ["slug"], sets: [["a"]] })
  await refuseUnlisted(match([blog], { slug: "a" }), source)
  const error = await refuseUnlisted(match([blog], { slug: "c" }), source).then(
    () => undefined,
    (raised: unknown) => raised,
  )
  expect(error).toMatchObject({ status: 404, message: "Page Not Found: /blog/c" })
  const taken: unknown[] = []
  await refuseUnlisted(match([blog], { slug: "c" }), source, {
    take: (index, caught) => (taken.push(index, caught), true),
  })
  expect(taken[0]).toBe(0)
  expect(taken[1]).toMatchObject({ status: 404 })
  await refuseUnlisted(match([blog], { slug: "c" }), undefined)
})
