import { describe, expect, test } from "bun:test"
import type { RenderContext } from "hamur/adapter"
import { compileSvelte, compileSvelteModule } from "./plugin.ts"

Bun.plugin({
  name: "hamur-svelte-search-test",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "server"),
      loader: "js",
    }))
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "server").code,
      loader: "js",
    }))
  },
})

const { render } = await import("./runtime/server.ts")
const { default: SearchCase } = await import("./test/SearchCase.svelte")

const calls: unknown[] = []
const navigator = {
  currentRoute: { path: "/posts", search: { page: 2, tab: "a" }, hash: "" },
  get: () => ({ state: "idle" }),
  subscribe: () => () => {},
  replace: async (to: string) => void calls.push(["replace", to]),
  navigate: async (to: string) => void calls.push(["navigate", to]),
}

describe("useSearch and Link query", () => {
  test("Link query writes the updater's result into the href and marks the link for trimming; useSearch reads the selection and set writes through the router", async () => {
    const probe: { set?: (...args: never[]) => Promise<void> } = {}
    const context = {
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
      tree: { components: [{ id: "p", component: SearchCase, props: { probe } }] },
      payload: {},
      head: {},
      app: {},
      stream: false,
      baseURL: "/",
      href: (to: string) => to,
      navigator,
    } as unknown as RenderContext
    const { body } = await render(context)
    const html = (body as string).replace(/<!--[\s\S]*?-->/g, "")
    expect(html).toContain('href="/posts?page=4&amp;tab=a"')
    expect(html).toContain("data-hamur-trim")
    expect(html).toContain("<i>3</i>")
    await probe.set!({ page: 1 } as never)
    await probe.set!(((prev: Record<string, unknown>) => ({ ...prev, page: 3 })) as never, { replace: false } as never)
    expect(calls).toEqual([
      ["replace", "/posts?page=1"],
      ["navigate", "/posts?page=3&tab=a"],
    ])
  })
})
