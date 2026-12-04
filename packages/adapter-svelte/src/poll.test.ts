import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { render } from "svelte/server"
import { compileSvelte, compileSvelteModule } from "./plugin.ts"

Bun.plugin({
  name: "hamur-svelte-poll-test",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte\/src\/.*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "server"),
      loader: "js",
    }))
    build.onLoad({ filter: /adapter-svelte\/src\/.*\.svelte$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "server").code,
      loader: "js",
    }))
  },
})

const { usePoll } = await import("./index.ts")
const { default: Poll } = await import("./test/Poll.svelte")

describe("usePoll and useOnline", () => {
  test("usePoll below 1000 ms throws a RangeError", () => {
    expect(() => usePoll(200)).toThrow(new RangeError("usePoll() needs at least 1000 ms (got 200)"))
  })

  test("on the server usePoll starts nothing and useOnline is true", async () => {
    const refreshed: unknown[] = []
    const first: boolean[] = []
    await Promise.resolve(
      render(Poll as never, {
        props: { router: { refresh: async (options?: unknown) => void refreshed.push(options) }, first } as never,
      }),
    )
    expect(first).toEqual([true])
    await new Promise((resolve) => setTimeout(resolve, 50))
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
