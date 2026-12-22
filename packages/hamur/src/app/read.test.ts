import { expect, test } from "bun:test"
import { defineHandler } from "../runtime/function.ts"
import { std } from "../server/std.ts"
import { param, read, searchParam } from "./read.ts"
import type { DataOf, ReadContext, Reads, ReadSource } from "./read.ts"
import type { Serialized } from "./serialized.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <T extends true>(): T | void => {}

interface Post {
  id: string
  title: string
  at: Date
}

const post: Post = { id: "a", title: "A", at: new Date(0) }
const getPost = defineHandler({
  method: "GET",
  input: std.object({ id: std.string() }),
  handler: ({ id }): Post => ({ ...post, id }),
})
const getAccount = defineHandler({ method: "GET", handler: () => ({ name: "Ada" }) })
const listReviews = defineHandler({
  method: "GET",
  input: std.object({ id: std.string(), after: std.optional(std.string()) }),
  handler: () => [{ stars: 5 }],
})
const loadStock = async ({ sku }: { sku: string }, { runtimeConfig, signal }: ReadContext) => ({
  sku,
  base: runtimeConfig.app.baseURL,
  aborted: signal.aborted,
  at: new Date(0),
})

test("read, param and searchParam build the plain declaration and call nothing", () => {
  let calls = 0
  const count = (_input: { id: string }) => ++calls
  expect(read(count, { id: param("id") })).toEqual({ fn: count, input: { id: { "~p": "id" } }, lazy: false } as never)
  expect(read(count, { id: "a" }, { lazy: true })).toEqual({ fn: count, input: { id: "a" }, lazy: true } as never)
  expect(read(getAccount)).toEqual({ fn: getAccount, input: undefined, lazy: false } as never)
  expect(searchParam("page")).toEqual({ "~s": "page" } as never)
  expect(param("...slug?")).toEqual({ "~p": "...slug?" } as never)
  expect(calls).toBe(0)
})

test("the data of a declaration has the types of its functions", () => {
  const typed = () => {
    const reads = {
      post: read(getPost, { id: param("id") }),
      reviews: read(listReviews, { id: param("id"), after: searchParam<string | undefined>("after") }, { lazy: true }),
      plain: read(getPost, { id: "a" }, { lazy: false }),
      account: read(getAccount),
      stock: read(loadStock, { sku: param("sku") }),
      nothing: read(async (): Promise<number> => 1),
    }
    const declared: Reads = reads
    type Data = DataOf<typeof reads>
    same<Equal<Data["post"], Post>>()
    same<Equal<Data["reviews"], Promise<{ stars: number }[]>>>()
    same<Equal<Data["plain"], Post>>()
    same<Equal<Data["account"], { name: string }>>()
    same<Equal<Data["stock"], { sku: string; base: string; aborted: boolean; at: Date }>>()
    same<Equal<Data["nothing"], number>>()
    same<Equal<keyof Data, "post" | "reviews" | "plain" | "account" | "stock" | "nothing">>()
    return declared
  }
  expect(typeof typed).toBe("function")
})

test("a value that may be undefined keeps it, a live handler gives its value, and what the payload cannot carry is refused", () => {
  const typed = () => {
    const maybe = defineHandler({ method: "GET", handler: (): Post | undefined => undefined })
    const live = defineHandler({
      live: true,
      async *handler() {
        yield { online: 1 }
      },
    })
    const file = defineHandler({ method: "GET", handler: () => new Blob([]) })
    const stream = defineHandler({
      method: "GET",
      async *handler() {
        yield 1
      },
    })
    const reads = { maybe: read(maybe), live: read(live), file: read(file), stream: read(stream) }
    type Data = DataOf<typeof reads>
    same<Equal<Data["maybe"], Post | undefined>>()
    same<Equal<Data["live"], { online: number }>>()
    same<Equal<Data["file"], Serialized<Blob>>>()
    const refused = (data: Data): string[] => [data.file.refused, data.stream.refused]
    return refused
  }
  expect(typeof typed).toBe("function")
})

test("a param is typed by its name, or by the type its schema gives", () => {
  const typed = () => {
    const [id, lang, slug, rest] = [param("id"), param("lang?"), param("...slug"), param("...slug?")] as const
    const [number, text, page] = [param<number>("id"), searchParam("after"), searchParam<number>("page")] as const
    same<Equal<typeof id, ReadSource<string>>>()
    same<Equal<typeof lang, ReadSource<string | undefined>>>()
    same<Equal<typeof slug, ReadSource<string[]>>>()
    same<Equal<typeof rest, ReadSource<string[]>>>()
    same<Equal<typeof number, ReadSource<number>>>()
    same<Equal<typeof text, ReadSource<string | string[] | undefined>>>()
    same<Equal<typeof page, ReadSource<number>>>()
    const byNumber = (_input: { id: number; page: number }) => ""
    const byPath = (_input: { slug: string[] }) => ""
    const nested = (_input: { filter: { tags: string[]; author?: string | string[] } }) => ""
    return [
      read(byNumber, { id: param<number>("id"), page: searchParam<number>("page") }),
      read(byPath, { slug: param("...slug") }),
      read(byPath, { slug: param("...slug?") }),
      read(nested, { filter: { tags: [param("tag"), "fixed"], author: searchParam("author") } }),
    ]
  }
  expect(typeof typed).toBe("function")
})

test("an input that does not fit the function does not compile", () => {
  const typed = () => {
    const byNumber = (_input: { id: number }) => ""
    // @ts-expect-error the input is missing
    read(getPost)
    // @ts-expect-error id is missing
    read(getPost, {})
    // @ts-expect-error the key is misspelled
    read(getPost, { idd: param("id") })
    // @ts-expect-error an optional key is misspelled
    read(listReviews, { id: param("id"), aftr: searchParam("after") })
    // @ts-expect-error id is a string
    read(getPost, { id: 1 })
    // @ts-expect-error the param may be undefined
    read(getPost, { id: param("id?") })
    // @ts-expect-error a search param may be undefined
    read(getPost, { id: searchParam("id") })
    // @ts-expect-error a query that repeats the key gives a list
    read(listReviews, { id: param("id"), after: searchParam("after") })
    // @ts-expect-error the param is a list
    read(getPost, { id: param("...slug") })
    // @ts-expect-error the param is a string
    read(byNumber, { id: param("id") })
    // @ts-expect-error a search param is a string
    read(byNumber, { id: searchParam("id") })
    // @ts-expect-error the function of app/ needs its input
    read(loadStock)
    // @ts-expect-error lazy is a boolean
    read(getPost, { id: param("id") }, { lazy: "yes" })
    // @ts-expect-error the second argument of the function is not a ReadContext
    read((_input: { id: string }, _ctx: { user: string }) => "", { id: param("id") })
  }
  expect(typeof typed).toBe("function")
})
