import { describe, expect, test } from "bun:test"
import { join } from "node:path"

describe("useHead in the browser", () => {
  test("an entry lives from the commit to the unmount, also for a page left at once", async () => {
    const run = Bun.spawn(["bun", join(import.meta.dir, "test/head-client.ts")], { stdout: "pipe", stderr: "pipe" })
    const [out, err, code] = await Promise.all([
      new Response(run.stdout).text(),
      new Response(run.stderr).text(),
      run.exited,
    ])
    expect(err).toBe("")
    expect(code).toBe(0)
    const result = JSON.parse(out)
    expect(result.order).toEqual({ title: "Page", live: 2 })
    expect(result.quickLeave).toEqual({ live: 0 })
    expect(result.afterFrame).toEqual({ live: 0 })
    expect(result.thrown).toEqual({ pushes: 0 })
    expect(result.patched).toBe("two")
    expect(result.final).toBeNull()
  })
})
