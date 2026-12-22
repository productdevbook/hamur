import { describe, expect, spyOn, test } from "bun:test"
import { createError } from "../app/error.ts"
import type { RenderEntry } from "../adapter/types.ts"
import { parse } from "../shared/serialize.ts"
import type { PageModule } from "../app/routes.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { readsOf } from "../../../../tests/utils/server-reads.ts"

type Entry = Pick<RenderEntry, "id" | "component" | "pending">

const payloadOf = (html: string) =>
  parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as Record<string, unknown>
const get = (handler: ReturnType<typeof createAppHandler>, path: string) =>
  handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))

/** Calls every component of the tree, so a page left out of it is never called. */
const callingAdapter = {
  render: async (ctx: { tree: { components: Entry[] } }) => ({
    body: ctx.tree.components
      .map((entry) => `[${entry.id}${entry.pending ? " pending" : ""}:${(entry.component as () => string)()}]`)
      .join(""),
  }),
}
const layouts = { default: async () => ({ default: () => "layout" }) }

function setup(meta: Record<string, unknown> | undefined, extra: Partial<LazyRoute> = {}) {
  const calls: string[] = []
  const chart: LazyRoute = {
    name: "chart",
    path: "/chart",
    file: "/root/app/pages/chart.ts",
    children: [],
    component: async () => ({
      default: () => {
        calls.push("render")
        return "chart"
      },
      meta: { ...meta, middleware: () => void calls.push("middleware") } as PageModule["meta"],
    }),
    ...readsOf({
      points: () => {
        calls.push("read")
        return [1, 2, 3]
      },
    }),
    ...extra,
  }
  return { calls, chart }
}

describe('ssr: "data-only"', () => {
  test("/chart runs its middleware and reads, renders the layout and an empty page place, and carries the data", async () => {
    const { calls, chart } = setup({ ssr: "data-only" })
    const handler = createAppHandler({ routes: [chart], layouts, adapter: callingAdapter, rootId: "r" })
    const response = await get(handler, "/chart")
    expect(response.status).toBe(200)
    const html = await response.text()
    expect(html).toContain('<div id="r">[layout:default:layout]</div>')
    expect(calls).toEqual(["middleware", "read"])
    expect(payloadOf(html)).toMatchObject({
      route: "chart",
      serverRendered: true,
      dataOnly: "chart",
      reads: { chart: { points: [1, 2, 3] } },
    })
  })

  test("the pending component covering the page renders in its place on the server", async () => {
    const { calls, chart } = setup({ ssr: "data-only" }, { pending: async () => ({ default: () => "loading" }) })
    const handler = createAppHandler({ routes: [chart], layouts, adapter: callingAdapter, rootId: "r" })
    const html = await (await get(handler, "/chart")).text()
    expect(html).toContain("[layout:default:layout][chart:pending pending:loading]")
    expect(calls).not.toContain("render")
  })

  test("a parent page renders and its data-only child does not; the child's read still runs", async () => {
    const { calls, chart } = setup({ ssr: "data-only" })
    const child: LazyRoute = { ...chart, name: "dash-chart", path: "/dash/chart" }
    const dash: LazyRoute = {
      name: "dash",
      path: "/dash",
      children: [child],
      component: async () => ({ default: () => "dash" }),
    }
    const handler = createAppHandler({ routes: [dash], layouts, adapter: callingAdapter, rootId: "r" })
    const html = await (await get(handler, "/dash/chart")).text()
    expect(html).toContain("[layout:default:layout][dash:dash]</div>")
    expect(calls).toEqual(["middleware", "read"])
    expect(payloadOf(html)).toMatchObject({ dataOnly: "dash-chart", reads: { "dash-chart": { points: [1, 2, 3] } } })
  })

  test("the route rule and config ssr take it for every page of the path; a page without it renders in full", async () => {
    const { calls, chart } = setup(undefined)
    const ruled = createAppHandler({
      routes: [chart],
      layouts,
      adapter: callingAdapter,
      rootId: "r",
      routeRules: { "/chart": { ssr: "data-only" } },
    })
    expect(payloadOf(await (await get(ruled, "/chart")).text()).dataOnly).toBe("chart")
    const configured = createAppHandler({
      routes: [chart],
      layouts,
      adapter: callingAdapter,
      rootId: "r",
      ssr: "data-only",
    })
    expect(payloadOf(await (await get(configured, "/chart")).text()).dataOnly).toBe("chart")
    expect(calls).not.toContain("render")
    const full = await (
      await get(createAppHandler({ routes: [chart], layouts, adapter: callingAdapter, rootId: "r" }), "/chart")
    ).text()
    expect(full).toContain("[layout:default:layout][chart:chart]")
    expect(payloadOf(full).dataOnly).toBeUndefined()
  })

  test("the function form gives the shell for /doc/a?raw=1 and full SSR for /doc/a, run per request with params and query", async () => {
    const seen: unknown[] = []
    const doc: LazyRoute = {
      name: "doc-id",
      path: "/doc/:id",
      children: [],
      component: async () => ({
        default: () => "doc",
        meta: {
          ssr: (ctx: { query: Record<string, unknown> }) => {
            seen.push(ctx)
            return ctx.query.raw === "1" ? "data-only" : true
          },
        },
      }),
    }
    const handler = createAppHandler({ routes: [doc], layouts, adapter: callingAdapter, rootId: "r" })
    const raw = await (await get(handler, "/doc/a?raw=1")).text()
    expect(raw).toContain('<div id="r">[layout:default:layout]</div>')
    expect(payloadOf(raw).dataOnly).toBe("doc-id")
    const full = await (await get(handler, "/doc/a")).text()
    expect(full).toContain("[layout:default:layout][doc-id:doc]")
    expect(payloadOf(full).dataOnly).toBeUndefined()
    expect(seen).toEqual([
      { params: { id: "a" }, query: { raw: "1" } },
      { params: { id: "a" }, query: {} },
    ])
  })

  test("a child less restrictive than its parent is raised, with one dev warning across requests", async () => {
    const intro: LazyRoute = {
      name: "docs-intro",
      path: "/docs/intro",
      file: "/root/app/pages/docs/intro.ts",
      children: [],
      component: async () => ({ default: () => "intro", meta: { ssr: true } }),
    }
    const docs: LazyRoute = {
      name: "docs",
      path: "/docs",
      file: "/root/app/pages/docs.ts",
      children: [intro],
      component: async () => ({ default: () => "docs", meta: { ssr: "data-only" } }),
    }
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      const handler = createAppHandler({ routes: [docs], layouts, adapter: callingAdapter, rootId: "r", dev: true })
      const html = await (await get(handler, "/docs/intro")).text()
      await get(handler, "/docs/intro")
      expect(html).toContain('<div id="r">[layout:default:layout]</div>')
      expect(payloadOf(html).dataOnly).toBe("docs")
      const lines = warn.mock.calls.map((args) => args.join(" ")).filter((line) => line.includes("meta.ssr"))
      expect(lines).toEqual([
        "[hamur] " +
          diagnostic(
            "HAMUR_W2015",
            'meta.ssr of app/pages/docs/intro.ts is true under "data-only" in app/pages/docs.ts; it renders as "data-only"',
          ),
      ])
    } finally {
      warn.mockRestore()
    }
  })

  test("a stricter child under a data-only parent answers the shell", async () => {
    const intro: LazyRoute = {
      name: "docs-intro",
      path: "/docs/intro",
      children: [],
      component: async () => ({ default: () => "intro", meta: { ssr: false } }),
    }
    const docs: LazyRoute = {
      name: "docs",
      path: "/docs",
      children: [intro],
      component: async () => ({ default: () => "docs", meta: { ssr: "data-only" } }),
    }
    const html = await (
      await get(createAppHandler({ routes: [docs], layouts, adapter: callingAdapter, rootId: "r" }), "/docs/intro")
    ).text()
    expect(html).toContain('<div id="r"></div>')
    expect(payloadOf(html)).toMatchObject({ serverRendered: false })
    expect(payloadOf(html).dataOnly).toBeUndefined()
  })

  test("an error of a read caught at the data-only page renders its boundary, not the empty place", async () => {
    const { chart } = setup(
      { ssr: "data-only" },
      {
        error: async () => ({ default: () => "boundary" }),
        ...readsOf({
          points: () => {
            throw createError({ status: 500, message: "down" })
          },
        }),
      },
    )
    const response = await get(
      createAppHandler({ routes: [chart], layouts, adapter: callingAdapter, rootId: "r" }),
      "/chart",
    )
    expect(response.status).toBe(500)
    const html = await response.text()
    expect(html).toContain("[layout:default:layout][chart:error:boundary]")
    expect(payloadOf(html).dataOnly).toBeUndefined()
  })

  test("a script-free page renders in full, with one dev line naming the page", async () => {
    const { calls, chart } = setup({ ssr: "data-only", scripts: false })
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      const handler = createAppHandler({ routes: [chart], layouts, adapter: callingAdapter, rootId: "r", dev: true })
      const html = await (await get(handler, "/chart")).text()
      await get(handler, "/chart")
      expect(html).toContain("[layout:default:layout][chart:chart]")
      expect(html).not.toContain("__hamur_payload")
      expect(calls.filter((call) => call === "render")).toHaveLength(2)
      const lines = warn.mock.calls.map((args) => args.join(" ")).filter((line) => line.includes("script-free"))
      expect(lines).toEqual([
        "[hamur] " +
          diagnostic(
            "HAMUR_W2016",
            'app/pages/chart.ts is "data-only" on the script-free page /chart, where no client renders it; it renders in full',
          ),
      ])
    } finally {
      warn.mockRestore()
    }
  })

  test("an invalid meta.ssr answers 500", async () => {
    const error = spyOn(console, "error").mockImplementation(() => {})
    try {
      const { chart } = setup({ ssr: "yes" })
      expect(
        (await get(createAppHandler({ routes: [chart], layouts, adapter: callingAdapter, rootId: "r" }), "/chart"))
          .status,
      ).toBe(500)
    } finally {
      error.mockRestore()
    }
  })
})
