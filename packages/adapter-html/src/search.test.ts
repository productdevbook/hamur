import { describe, expect, test } from "bun:test"
import type { RenderContext } from "hamur/adapter"
import { Link, useSearch } from "./index.ts"
import { render } from "./runtime/server.ts"

const calls: unknown[] = []
const navigator = {
  currentRoute: { path: "/posts", search: { page: 2, tab: "a" }, hash: "" },
  get: () => ({ state: "idle" }),
  subscribe: () => () => {},
  replace: async (to: string) => void calls.push(["replace", to]),
  navigate: async (to: string) => void calls.push(["navigate", to]),
}

function context(component: () => string): RenderContext {
  return {
    url: new URL("http://localhost/posts?page=3"),
    route: {
      name: "posts",
      path: "/posts",
      fullPath: "/posts?page=3",
      params: {},
      query: { page: "3" },
      search: { page: 3 },
      hash: "",
      meta: {},
      matched: [],
    },
    tree: { components: [{ id: "p", component }] },
    payload: {},
    head: {},
    app: {},
    stream: false,
    baseURL: "/",
    href: (to: string) => to,
    navigator,
  } as unknown as RenderContext
}

describe("useSearch and Link query", () => {
  test("Link query writes the updater's result into the href and marks the link for trimming; useSearch reads the selection and set writes through the router", async () => {
    let search!: ReturnType<typeof useSearch<number>>
    const { body } = await render(
      context(() => {
        search = useSearch((value) => (value as unknown as { page: number }).page)
        return `${Link({ to: "/posts", query: (prev) => ({ ...(prev as object), page: (prev as unknown as { page: number }).page + 1, tab: "a" }) as never, children: "next" })}<i>${search.value}</i>`
      }),
    )
    expect(body).toContain('href="/posts?page=4&amp;tab=a"')
    expect(body).toContain("data-hamur-trim")
    expect(body).toContain("<i>3</i>")
    await search.set({ page: 1 } as never)
    await search.set(((prev: Record<string, unknown>) => ({ ...prev, page: 3 })) as never, { replace: false })
    expect(calls).toEqual([
      ["replace", "/posts?page=1"],
      ["navigate", "/posts?page=3&tab=a"],
    ])
  })
})
