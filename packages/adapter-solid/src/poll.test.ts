import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import type { RenderContext } from "hamur/adapter"
import { useOnline, usePoll } from "./index.ts"
import { render } from "./runtime/server.ts"

describe("usePoll and useOnline", () => {
  test("usePoll below 1000 ms throws a RangeError", () => {
    expect(() => usePoll(200)).toThrow(new RangeError("usePoll() needs at least 1000 ms (got 200)"))
  })

  test("on the server usePoll starts nothing and useOnline is true", async () => {
    const refreshed: unknown[] = []
    const Page = () => {
      usePoll(1000)
      return `online=${useOnline()()}`
    }
    const navigator = {
      get: () => ({ state: "idle" }),
      subscribe: () => () => {},
      refresh: async (options?: unknown) => void refreshed.push(options),
    }
    const context = {
      url: new URL("http://localhost/"),
      route: {
        name: "index",
        path: "/",
        fullPath: "/",
        params: {},
        query: {},
        search: {},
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
      navigator,
    } as unknown as RenderContext
    const { body } = await render(context)
    expect(String(body)).toContain("online=true")
    expect(refreshed).toEqual([])
  })

  test("a poll refreshes with its keys while mounted and stops on unmount; useOnline follows the events", async () => {
    const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/poll-client.ts")], {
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
    expect(result.mountedWith.seen).toBe(true)
    expect(result.polled).toBeGreaterThanOrEqual(2)
    expect(result.first).toEqual(["todos"])
    expect(result.offline).toBe(false)
    expect(result.online).toBe(true)
    expect(result.after).toBe(result.stoppedAt)
    expect(result.listeners).toBe(0)
  })
})
