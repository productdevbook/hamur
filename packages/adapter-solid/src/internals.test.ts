import { expect, test } from "bun:test"
import { join } from "node:path"

test("the solid-js/internal uses keep their shape in the client build", async () => {
  const run = Bun.spawn(["bun", "--conditions=browser", join(import.meta.dir, "test/internals-client.ts")], {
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
  expect(JSON.parse(out)).toEqual({ before: "undefined", after: "function", arity: 3, createOwner: "function" })
})
