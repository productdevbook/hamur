import { expect, test } from "bun:test"
import { createAppHandler, type LazyRoute } from "../runtime/handler.ts"
import type { RenderContext } from "../adapter/types.ts"
import { createHead, loadHeadInput } from "./head.ts"
import { redirect } from "./redirect.ts"
import { runLoaders, type BaseLoaderContext, type LoaderModule } from "./loader.ts"

const page = (name: string, path: string, mod: Record<string, unknown>, children: LazyRoute[] = []): LazyRoute => ({
  name,
  path,
  children,
  component: async () => ({ default: name }),
  loader: async () => mod,
})

function serve(routes: LazyRoute[], render?: (ctx: RenderContext) => void) {
  const made = createAppHandler({
    routes,
    adapter: { render: async (ctx: RenderContext) => (render?.(ctx), { body: "<p>page</p>" }) },
    rootId: "r",
    errorPage: () => "error",
    server: { logLevel: "silent" },
  })
  return (path: string) => made.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }))
}

test("the head of a load file renders in the document head from its load's data", async () => {
  const response = await serve([
    page("post", "/blog/:slug", {
      load: ({ params }: { params: Record<string, string> }) => ({ title: `Post ${params.slug}` }),
      head: ({ data }: { data: { title: string } }) => ({
        title: data.title,
        seo: { description: "About the post", ogType: "article" },
      }),
    }),
  ])("/blog/a")
  const html = await response.text()
  expect(html).toContain("<title>Post a</title>")
  expect(html).toContain('<meta name="description" content="About the post" data-hamur-head>')
  expect(html).toContain('<meta property="og:type" content="article" data-hamur-head>')
})

test("a head without a load runs with data undefined, and jsonLd passes through", async () => {
  let seen: unknown = "unset"
  const html = await (
    await serve([
      page("about", "/about", {
        head: ({ data }: { data: unknown }) => (
          (seen = data),
          { title: "About", jsonLd: { "@type": "WebPage", name: "About" } }
        ),
      }),
    ])("/about")
  ).text()
  expect(seen).toBeUndefined()
  expect(html).toContain("<title>About</title>")
  expect(html).toContain("application/ld+json")
})

test("heads stack outermost route first, so the page's title wins and a component's useHead wins over both", async () => {
  const routes = [
    page(
      "blog",
      "/blog",
      { load: () => "blog", head: () => ({ title: "Blog", meta: [{ name: "author", content: "layout" }] }) },
      [page("post", "/blog/:slug", { load: () => "post", head: ({ data }: { data: string }) => ({ title: data }) })],
    ),
  ]
  const html = await (await serve(routes)("/blog/a")).text()
  expect(html).toContain("<title>post</title>")
  expect(html).toContain('<meta name="author" content="layout" data-hamur-head>')
  const withComponent = await (
    await serve(routes, (ctx) => void ctx.head.push({ title: "Component" }))("/blog/a")
  ).text()
  expect(withComponent).toContain("<title>Component</title>")
})

test("the head of the parent route sees the parent's data and the page's head runs after the page's load", async () => {
  const order: string[] = []
  const routes = [
    page(
      "blog",
      "/blog",
      {
        load: () => (order.push("load blog"), "B"),
        head: ({ data }: { data: string }) => (order.push(`head blog ${data}`), {}),
      },
      [
        page("post", "/blog/:slug", {
          load: () => (order.push("load post"), "P"),
          head: ({ data }: { data: string }) => (order.push(`head post ${data}`), {}),
        }),
      ],
    ),
  ]
  expect((await serve(routes)("/blog/a")).status).toBe(200)
  expect(order.indexOf("load blog")).toBeLessThan(order.indexOf("head blog B"))
  expect(order.indexOf("load post")).toBeLessThan(order.indexOf("head post P"))
})

test("a throwing head is a load error: the error page answers with its status", async () => {
  const response = await serve([
    page("post", "/post", {
      load: () => 1,
      head: () => {
        throw new Error("no head")
      },
    }),
  ])("/post")
  expect(response.status).toBe(500)
})

test("a load that redirects does not run head", async () => {
  let ran = false
  const response = await serve([
    page("old", "/old", { load: () => redirect("/new"), head: () => ((ran = true), { title: "x" }) }),
    page("new", "/new", {}),
  ])("/old")
  expect(response.status).toBeGreaterThanOrEqual(300)
  expect(response.status).toBeLessThan(400)
  expect(ran).toBe(false)
})

test("runLoaders hands each outcome the head its module returned, and an async head is awaited", async () => {
  const ctx = {
    params: {},
    query: {},
    search: {},
    url: new URL("http://localhost/"),
    route: {},
  } as unknown as BaseLoaderContext
  const mod = {
    load: () => ({ n: 1 }),
    head: async ({ data }: { data: { n: number } }) => ({ title: `n${data.n}` }),
  } as unknown as LoaderModule
  const outcomes = await runLoaders([{ name: "a", loader: async () => mod }], ctx)
  expect(outcomes).toEqual([
    { name: "a", type: "data", data: { n: 1 }, head: { title: "n1" }, urlReads: { params: [], search: [] } },
  ])
})

test("seo becomes meta in the same entry, below the meta the result lists itself", () => {
  const entry = loadHeadInput({
    title: "T",
    meta: [{ name: "robots", content: "noindex" }],
    seo: { description: "D", robots: "all" },
  })
  expect(entry.title).toBe("T")
  expect(entry.meta).toEqual([
    { name: "description", content: "D" },
    { name: "robots", content: "all" },
    { name: "robots", content: "noindex" },
  ])
  const head = createHead()
  head.push(entry)
  expect(head.render().head.join("")).toContain("<title>T</title>")
})

test("with a streamed body the loader head's title is in the first chunk of the response", async () => {
  const encoder = new TextEncoder()
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(encoder.encode("<p>shell"))
      await gate
      controller.enqueue(encoder.encode("</p>"))
      controller.close()
    },
  })
  const made = createAppHandler({
    routes: [
      page("post", "/post", {
        load: () => ({ title: "Streamed" }),
        head: ({ data }: { data: { title: string } }) => ({ title: data.title }),
      }),
    ],
    adapter: { render: async () => ({ body }) },
    rootId: "r",
    server: { logLevel: "silent" },
  })
  const response = await made.fetch(new Request("http://localhost/post", { headers: { accept: "text/html" } }))
  expect(response.body).toBeInstanceOf(ReadableStream)
  const reader = response.body!.getReader()
  const first = new TextDecoder().decode((await reader.read()).value)
  expect(first).toContain("<title>Streamed</title>")
  release()
  await reader.cancel()
})
