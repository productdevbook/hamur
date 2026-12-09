import { describe, expect, test } from "bun:test"
import { createSSRApp, defineComponent, effectScope, h, nextTick, shallowReactive, watchEffect } from "vue"
import { renderToString } from "vue/server-renderer"
import { createRouterApi } from "hamur/adapter"
import { HrefKey, RouteKey, RouterKey } from "./context.ts"
import { Link, useSearch } from "./index.ts"

const calls: unknown[] = []
const navigator = {
  currentRoute: { path: "/posts", search: { page: 2, tab: "a" }, hash: "" },
  replace: async (to: string) => void calls.push(["replace", to]),
  navigate: async (to: string) => void calls.push(["navigate", to]),
}

function appOf(component: ReturnType<typeof defineComponent>, search: Record<string, unknown>) {
  const route = shallowReactive({
    name: "posts",
    path: "/posts",
    fullPath: "/posts",
    params: {},
    query: {},
    search,
    hash: "",
    meta: {},
    matched: [],
  })
  const app = createSSRApp(component)
  app.provide(RouteKey, route as never)
  app.provide(RouterKey, createRouterApi({ navigator, baseURL: "/" }))
  app.provide(HrefKey, ((to: string) => to) as never)
  return { app, route }
}

describe("useSearch and Link query", () => {
  test("Link query writes the updater's result into the href and marks the link for trimming; useSearch reads the selection", async () => {
    const Page = defineComponent({
      setup() {
        const page = useSearch((search) => (search as unknown as { page: number }).page)
        return () =>
          h("div", [
            h(
              Link,
              { to: "/posts", query: (prev: { page: number }) => ({ ...prev, page: prev.page + 1, tab: "a" }) },
              () => "next",
            ),
            h("i", String(page.value.value)),
          ])
      },
    })
    const html = await renderToString(appOf(Page, { page: 3 }).app)
    expect(html).toContain('href="/posts?page=4&amp;tab=a"')
    expect(html).toContain("data-hamur-trim")
    expect(html).toContain("<i>3</i>")
  })

  test("the selection changes only when the selected value does; set writes through the router", async () => {
    const Page = defineComponent({ setup: () => () => null })
    const { app, route } = appOf(Page, { page: 1 })
    const scope = effectScope()
    const search = scope.run(() =>
      app.runWithContext(() => useSearch((value) => (value as unknown as { page: number }).page)),
    )!
    const seen: number[] = []
    scope.run(() => watchEffect(() => void seen.push(search.value.value)))
    route.search = { page: 1, tab: "a" }
    await nextTick()
    route.search = { page: 2, tab: "a" }
    await nextTick()
    expect(seen).toEqual([1, 2])
    await search.set({ page: 1 } as never)
    await search.set(((prev: Record<string, unknown>) => ({ ...prev, page: 3 })) as never, { replace: false })
    expect(calls).toEqual([
      ["replace", "/posts?page=1"],
      ["navigate", "/posts?page=3&tab=a"],
    ])
    scope.stop()
  })

  test("useSearch outside a Hamur app throws", () => {
    expect(() =>
      createSSRApp(defineComponent({ setup: () => (useSearch(), () => null) })).runWithContext(() => useSearch()),
    ).toThrow("HAMUR_E4104 useSearch() must be called inside a Hamur app")
  })
})
