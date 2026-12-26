import { describe, expect, test } from "bun:test"
import type { RenderContext, ResolvedRoute } from "hamur/adapter"
import { createAppContext, createHead, createState } from "hamur/adapter"
import { beginIslandPage, markIsland, renderedIslands } from "../../hamur/src/app/island.ts"
import { defineIsland, island } from "./index.ts"
import { hydrateIsland, mountIsland, unmountIsland } from "./runtime/island.ts"
import { render, renderComponent } from "./runtime/server.ts"

const route: ResolvedRoute = {
  name: "index",
  path: "/",
  fullPath: "/",
  params: {},
  query: {},
  search: {},
  hash: "",
  meta: {},
  matched: [],
}

const Counter = markIsland(
  defineIsland<{ start: number }>({ render: ({ start }) => `<button>count ${start}</button>`, hydrate: () => {} }),
  "islands/Counter",
)
const Panel = markIsland(
  defineIsland<{ start: number }>({
    render: ({ start }) => `<section>${island(Counter, { start })}</section>`,
    hydrate: () => {},
  }),
  "islands/Panel",
)

function page(component: () => string): { ctx: RenderContext; app: RenderContext["app"] } {
  const app = createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
  const url = new URL("http://localhost/")
  beginIslandPage(app, {
    file: "app/pages/index.ts",
    library: "html",
    render: renderComponent,
    context: { app, url, route, baseURL: "/" },
  })
  const ctx = {
    url,
    route,
    tree: { components: [{ id: "index", component }] },
    payload: {},
    head: app.head,
    app,
    stream: false,
    baseURL: "/",
    href: (to: unknown) => String(to),
  } as unknown as RenderContext
  return { ctx, app }
}

describe("island", () => {
  test("renders each island's HTML in its element, the directive and the serialized props as attributes", async () => {
    const { ctx, app } = page(() => `<h1>Post</h1>${island(Counter, { start: 2 }, { on: "visible" })}`)
    const { body } = await render(ctx)
    expect(body).toMatch(
      /<hamur-island uid="i0" component="#hamur-chunk\/islands\/Counter" library="html" on="visible" props="[^"]*" ssr><button>count 2<\/button><\/hamur-island>/,
    )
    expect(renderedIslands(app)?.keys).toContain("islands/Counter")
  })

  test("escapes island attributes in place on every render pass", async () => {
    const passes: string[] = []
    const { ctx } = page(() => {
      const html = island(Counter, { start: 5 }, { persist: `a&<b>"'`, persistProps: true })
      passes.push(html)
      return html
    })
    await render(ctx)
    expect(passes).toHaveLength(2)
    for (const html of passes)
      expect(html).toContain(`props="{&quot;start&quot;:5}" ssr persist="a&amp;&lt;b&gt;&quot;'" persist-props>`)
  })

  test("on only writes the fallback and no render", async () => {
    const { ctx } = page(() => island(Counter, { start: 2 }, { on: "only", fallback: "<p>wait</p>" }))
    const { body } = await render(ctx)
    expect(body).toMatch(
      /^<!--hamur-page--><hamur-island uid="i0"[^>]* on="only"[^>]*><p>wait<\/p><\/hamur-island><!--\/hamur-page-->$/,
    )
    expect(body).not.toContain("count 2")
  })

  test("an island inside an island is its own element with the next uid", async () => {
    const { ctx } = page(() => island(Panel, { start: 5 }))
    const { body } = await render(ctx)
    expect(body).toMatch(
      /<hamur-island uid="i0"[^>]*><section><hamur-island uid="i1"[^>]*><button>count 5<\/button><\/hamur-island><\/section><\/hamur-island>/,
    )
  })

  test("a function prop and a component outside app/islands fail the render", async () => {
    await expect(render(page(() => island(Counter, { start: 1, onClick() {} } as never)).ctx)).rejects.toThrow(
      'Island prop "onClick" of Counter cannot be serialized',
    )
    await expect(render(page(() => island(defineIsland({ render: () => "", hydrate: () => {} }))).ctx)).rejects.toThrow(
      "is not in app/islands/",
    )
  })

  test("text that looks like an island marker stays as written", async () => {
    const { ctx } = page(() => `<p>&lt;!--hamur-island i0--&gt;</p>${island(Counter, { start: 3 })}`)
    const { body } = await render(ctx)
    expect(String(body).match(/count 3/g)).toHaveLength(1)
    expect(body).toContain("<p>&lt;!--hamur-island i0--&gt;</p>")
  })
})

describe("island entry", () => {
  const ctx = {} as never

  test("hydrateIsland calls hydrate with the element and props, unmountIsland its cleanup", () => {
    const calls: string[] = []
    const component = defineIsland<{ n: number }>({
      render: () => "",
      hydrate: (_, { n }) => (calls.push(`hydrate ${n}`), () => void calls.push("cleanup")),
    })
    const el = {} as Element
    hydrateIsland(el, component, { n: 1 }, ctx)
    unmountIsland(el)
    unmountIsland(el)
    expect(calls).toEqual(["hydrate 1", "cleanup"])
  })

  test("mountIsland writes render's HTML into the element, then hydrates", () => {
    const events: string[] = []
    const el = {
      replaceChildren: () => events.push("clear"),
      set innerHTML(value: string) {
        events.push(String(value))
      },
    } as unknown as Element
    mountIsland(el, defineIsland({ render: () => "<b>x</b>", hydrate: () => void events.push("hydrate") }), {}, ctx)
    expect(events).toEqual(["clear", "<b>x</b>", "hydrate"])
  })
})
