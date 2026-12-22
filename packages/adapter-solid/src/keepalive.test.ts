import { expect, test } from "bun:test"
import { join } from "node:path"
import { createComponent } from "solid-js"
import { Dynamic } from "@solidjs/web"
import type { RenderContext, RenderTree, ResolvedRoute } from "hamur/adapter"
import { markKeepAlive } from "../../hamur/src/app/keepalive-key.ts"

const { Outlet } = await import("./index.ts")
const { render } = await import("./runtime/server.ts")

const route = (name: string, meta: ResolvedRoute["meta"] = {}): ResolvedRoute => ({
  name,
  path: `/${name}`,
  fullPath: `/${name}`,
  params: {},
  query: {},
  search: {},
  hash: "",
  meta,
  matched: [],
})
const Layout = () =>
  createComponent(Dynamic, {
    component: "main",
    get children() {
      return createComponent(Outlet as () => null, {})
    },
  } as never)
const Page = () => createComponent(Dynamic, { component: "p", children: "A" } as never)

async function body(tree: RenderTree, at: ResolvedRoute): Promise<string> {
  const ctx = {
    url: new URL(`http://localhost${at.path}`),
    route: at,
    tree: markKeepAlive(tree, at, true),
    payload: {},
    head: {},
    app: {},
    stream: false,
    baseURL: "/",
    href: (to: string) => to,
  } as unknown as RenderContext
  return ((await render(ctx)).body as string)
    .replace(/ _hk=(?:"[^"]*"|[^\s>]*)/g, "")
    .replace(/\s+>/g, ">")
    .replace(/<!--[\s\S]*?-->/g, "")
}

test("the server wraps a keep-alive page in its shown wrapper, under a layout and at the top level, and leaves a page that does not keep alone", async () => {
  expect(
    await body(
      {
        components: [
          { id: "layout:default", component: Layout },
          { id: "a", component: Page },
        ],
      },
      route("a"),
    ),
  ).toBe('<main><div data-hamur-keepalive="a" style="display:contents"><p>A</p></div></main>')
  expect(await body({ components: [{ id: "a", component: Page }] }, route("a"))).toBe(
    '<div data-hamur-keepalive="a" style="display:contents"><p>A</p></div>',
  )
  expect(
    await body(
      {
        components: [
          { id: "layout:default", component: Layout },
          { id: "a", component: Page },
        ],
      },
      route("a", { keepalive: false }),
    ),
  ).toBe("<main><p>A</p></main>")
})

test("a kept page keeps its state in a hidden div across /a → /b → /a and renders its own route and data while hidden, an unkept one mounts again, an eleventh kept page drops the first, and a layoutless app keeps its top-level pages", async () => {
  const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/keepalive-client.ts")], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  expect(err).toBe("")
  expect(code).toBe(0)
  expect(JSON.parse(out)).toEqual({
    kept: { a: 3 },
    keptLog: ["+a", "-a", "+b", "-b", "+a"],
    keptSeen: ["a /a a read a", "b /b b read b"],
    unkept: { a: 0 },
    unkeptLog: ["+a", "-a", "+b", "-b", "+a"],
    eleventh: { p1: 0, p2: 3 },
    layoutless: { a: 3 },
  })
})
