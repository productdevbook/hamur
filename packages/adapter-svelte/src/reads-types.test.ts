import { expect, test } from "bun:test"
import { defineHandler, std } from "hamur/server"
import type * as Api from "./index.ts"
import type { ReadContext } from "./index.ts"

// Loading index.ts here, without the Svelte compiler that index.test.ts registers, would cache its .svelte imports as file paths for every later test file.
declare const useData: typeof Api.useData
declare const param: typeof Api.param
declare const read: typeof Api.read
declare const searchParam: typeof Api.searchParam

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const is =
  <T>() =>
  <U>(value: U, ..._wrong: Equal<T, U> extends true ? [] : [never]) =>
    value

interface Post {
  id: string
  title: string
  at: Date
}

test("useData(reads) has the types of the declared functions, with none written in the page", () => {
  const typed = () => {
    const getPost = defineHandler({
      method: "GET",
      input: std.object({ id: std.string() }),
      handler: ({ id }): Post => ({ id, title: "A", at: new Date(0) }),
    })
    const listReviews = defineHandler({
      method: "GET",
      input: std.object({ id: std.string(), after: std.optional(std.string()) }),
      handler: () => [{ stars: 5 }],
    })
    const getAccount = defineHandler({ method: "GET", handler: () => ({ name: "Ada" }) })
    const loadStock = async ({ sku }: { sku: string }, { runtimeConfig }: ReadContext) => ({
      sku,
      base: runtimeConfig.app.baseURL,
    })
    const reads = {
      post: read(getPost, { id: param("id") }),
      reviews: read(listReviews, { id: param("id"), after: searchParam<string | undefined>("after") }, { lazy: true }),
      account: read(getAccount),
      stock: read(loadStock, { sku: param("id") }),
    }
    const data = useData(reads)
    is<Post>()(data.value.post)
    is<Promise<{ stars: number }[]>>()(data.value.reviews)
    is<{ name: string }>()(data.value.account)
    is<{ sku: string; base: string }>()(data.value.stock)
    // @ts-expect-error the post has no such key
    void data.value.post.titel
    // @ts-expect-error nothing is declared under this name
    void data.value.comments
    // @ts-expect-error the key of the input is misspelled
    read(getPost, { idd: param("id") })
    // @ts-expect-error not a declaration
    useData({ post: 1 })
  }
  expect(typeof typed).toBe("function")
})

test("useData() without a declaration is typed as before", () => {
  const typed = () => {
    const free = useData<{ greeting: string }>()
    const unnamed = useData()
    is<{ greeting: string }>()(free.value)
    is<unknown>()(unnamed.value)
  }
  expect(typeof typed).toBe("function")
})
