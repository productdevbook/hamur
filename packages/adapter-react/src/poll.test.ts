import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { createElement } from "react"
import { renderToString } from "react-dom/server"
import { RouterContext } from "./context.ts"
import { useOnline, usePoll } from "./index.ts"

describe("usePoll and useOnline", () => {
  test("usePoll below 1000 ms throws a RangeError", () => {
    expect(() => usePoll(200)).toThrow(new RangeError("usePoll() needs at least 1000 ms (got 200)"))
  })

  test("on the server usePoll starts nothing and useOnline is true", () => {
    const refreshed: unknown[] = []
    const Page = () => {
      usePoll(1000)
      return createElement("p", null, String(useOnline()))
    }
    const router = { refresh: async (options?: unknown) => void refreshed.push(options) }
    expect(renderToString(createElement(RouterContext.Provider, { value: router as never }, createElement(Page)))).toBe(
      "<p>true</p>",
    )
    expect(refreshed).toEqual([])
  })

  test("a poll refreshes with its keys while mounted and stops on unmount; useOnline follows the events", async () => {
    const run = Bun.spawn(["bun", join(import.meta.dir, "test/poll-client.ts")], { stdout: "pipe", stderr: "pipe" })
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
