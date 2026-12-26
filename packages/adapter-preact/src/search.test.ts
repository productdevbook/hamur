import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { h } from "preact"
import { renderToString } from "preact-render-to-string"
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
    expect(result.calls).toEqual([
      ["replace", "/posts?page=1"],
      ["navigate", "/posts?page=3&tab=a"],
    ])
  })

  test("useSearch outside a Hamur app throws", () => {
    const Bare = () => h("p", null, String(useSearch().value))
    expect(() => renderToString(h(Bare, null))).toThrow("HAMUR_E4401 useSearch() must be used inside a Hamur app")
  })

  test("Link query writes the updater's result into the href and marks the link for trimming", () => {
    const Page = () =>
      h(
        "div",
        null,
        h(
          Link,
          { to: "/posts", query: (prev: { page: number }) => ({ ...prev, page: prev.page + 1, tab: "a" }) } as never,
          "next",
        ),
        h("i", null, String(useSearch((search) => (search as unknown as { page: number }).page).value)),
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
    expect(html).toContain("data-hamur-trim")
    expect(html).toContain("<i>3</i>")
  })
})
