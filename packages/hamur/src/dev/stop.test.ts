import { expect, test } from "bun:test"
import { join } from "node:path"
import { askToStop } from "./stop.ts"

const STOP = JSON.stringify(join(import.meta.dir, "stop.ts"))

test("on Windows the stop is a message, so the child's own handler runs before it ends", async () => {
  const { promise: ready, resolve } = Promise.withResolvers<void>()
  const child = Bun.spawn(
    [
      process.execPath,
      "-e",
      `import { onStopMessage } from ${STOP}; onStopMessage(() => process.exit(7)); process.send("ready")`,
    ],
    { stdio: ["ignore", "inherit", "inherit"], ipc: () => resolve() },
  )
  await ready
  askToStop(child, "win32")
  expect(await child.exited).toBe(7)
}, 20_000)

test("a child no message can reach gets the signal, and one that ended is left alone", async () => {
  const child = Bun.spawn([process.execPath, "-e", "setInterval(() => {}, 1000)"], {
    stdio: ["ignore", "inherit", "inherit"],
  })
  askToStop(child, "win32")
  expect(await child.exited).toBe(143)
  expect(() => askToStop(child, "win32")).not.toThrow()
}, 20_000)
