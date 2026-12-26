import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { locationHref } from "hamur/adapter"
import { createElement } from "react"
import { renderToString } from "react-dom/server"
import { buildElement } from "./context.ts"
import { Link, useSearch } from "./index.ts"

describe("useSearch and Link query", () => {
  test("a component selecting one key renders again only when that key changes; set writes through the router", async () => {
    const run = Bun.spawn(["bun", join(import.meta.dir, "test/search-client.ts")], { stdout: "pipe", stderr: "pipe" })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    const result = JSON.parse(out)
    expect(result.first).toEqual({ page: 1, tab: 1, app: 1, route: 1 })
    expect(result.afterTab).toEqual({ page: 1, tab: 2, app: 1, route: 2 })
    expect(result.afterPage).toEqual({ page: 2, tab: 2, app: 1, route: 3 })
    expect(result.seen).toEqual({ bad: 0, oldRenders: 1 })
    expect(result.calls).toEqual([
      ["replace", "/posts?page=1"],
      ["navigate", "/posts?page=3&tab=a"],
    ])
  })

  test("useSearch outside a Hamur app throws", () => {
    const Bare = () => createElement("p", null, String(useSearch().value))
    expect(() => renderToString(createElement(Bare))).toThrow("HAMUR_E4001 useSearch() must be used inside a Hamur app")
  })

  test("Link query writes the updater's result into the href and marks the link for trimming", () => {
    const Page = () =>
      createElement(
        "div",
        null,
        createElement(
          Link,
          { to: "/posts", query: (prev: { page: number }) => ({ ...prev, page: prev.page + 1, tab: "a" }) } as never,
          "next",
        ),
        createElement("i", null, String(useSearch((search) => (search as unknown as { page: number }).page).value)),
      )
    const context = {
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
      tree: { components: [{ id: "p", component: Page }] },
      app: {},
      head: {},
      href: (to: string) => to,
      baseURL: "/",
    }
    const html = renderToString(buildElement(context as never))
    expect(html).toContain('href="/posts?page=4&amp;tab=a"')
    expect(html).toContain('data-hamur-trim=""')
    expect(html).toContain("<i>3</i>")
  })
  test("Link carries the searchRetain keys of the page on screen and lets the target win", () => {
    const Page = () =>
      createElement(
        "div",
        null,
        createElement(Link, { to: "/list/a" }, "a"),
        createElement(Link, { to: "/list/b?view=table" }, "b"),
        createElement(Link, { to: { path: "/list/c", query: { tab: "a" } } }, "c"),
        createElement(Link, { to: { query: { page: 2 } } }, "d"),
      )
    const context = {
      route: {
        name: "list",
        path: "/list",
        fullPath: "/list?view=grid",
        params: {},
        query: { view: "grid" },
        search: { view: "grid" },
        hash: "",
        meta: {},
        matched: [{ name: "list", path: "/list", meta: {}, searchRetain: ["view"] }],
      },
      tree: { components: [{ id: "p", component: Page }] },
      app: {},
      head: {},
      href: (to: Parameters<typeof locationHref>[1]) => (typeof to === "string" ? to : locationHref([], to)),
      baseURL: "/",
    }
    const html = renderToString(buildElement(context as never))
    expect(html).toContain('href="/list/a?view=grid"')
    expect(html).toContain('href="/list/b?view=table"')
    expect(html).toContain('href="/list/c?view=grid&amp;tab=a"')
    const own = /<a[^>]*>d</.exec(html)![0]
    expect(own).toContain('href="/list?view=grid&amp;page=2"')
    expect(own).toContain('data-hamur-trim=""')
  })
})
