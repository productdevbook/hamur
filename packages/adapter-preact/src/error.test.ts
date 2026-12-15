import { expect, test } from "bun:test"
import { join } from "node:path"

test("useError in the browser is the error of the tree on screen, from its first render", async () => {
  const run = Bun.spawn(["bun", join(import.meta.dir, "test/error-client.ts")], { stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
    run.exited,
  ])
  expect(err).toBe("")
  expect(code).toBe(0)
  expect(JSON.parse(out)).toEqual({
    shown: ["page first", "page second"],
    recovered: "layout none home",
    settled: "layout none home",
    below: "layout missing caught missing",
    left: "layout none home",
  })
})
