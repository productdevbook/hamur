import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createComponent } from "solid-js"
import type { RenderContext } from "hamur/adapter"
import { Link, useSearch } from "./index.ts"
import { render } from "./runtime/server.ts"

describe("useSearch and Link query", () => {
  test("Link query writes the updater's result into the href and marks the link for trimming; useSearch reads the selection", async () => {
    const Page = () => {
      const page = useSearch((search) => (search as unknown as { page: number }).page)
      return [
        createComponent(Link, {
          to: "/posts",
          query: (prev: { page: number }) => ({ ...prev, page: prev.page + 1, tab: "a" }),
          children: "next",
        } as never),
        `page=${page.value()}`,
      ] as never
    }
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
      tree: { components: [{ id: "p", component: Page }] },
      payload: {},
      head: {},
      app: {},
      stream: false,
      baseURL: "/",
      href: (to: string) => to,
    } as unknown as RenderContext
    const { body } = await render(context)
    expect(String(body)).toContain('href="/posts?page=4&amp;tab=a"')
    expect(String(body)).toContain("data-hamur-trim")
    expect(String(body)).toContain("page=")
  })

  test("the selection changes only when the selected value does; set writes through the router", async () => {
    const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/search-client.ts")], {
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
    const result = JSON.parse(out)
    expect(result.seen).toEqual([1, 2])
    expect(result.calls).toEqual([
      ["replace", "/posts?page=1"],
      ["navigate", "/posts?page=3&tab=a"],
    ])
  })
})
