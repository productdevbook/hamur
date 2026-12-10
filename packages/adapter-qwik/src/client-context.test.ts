import { expect, test } from "bun:test"
import type { ClientContext } from "hamur/adapter"

test("on a page whose client starts on load, clientContext() called before the start waits for it", async () => {
  const fresh: typeof import("./client-context.ts") = await import(`./client-context.ts?fresh=${crypto.randomUUID()}`)
  const ctx = { root: {} } as unknown as ClientContext
  let settled = false
  const asked = fresh.clientContext().finally(() => (settled = true))
  await Bun.sleep(10)
  expect(settled).toBe(false)
  expect(fresh.startedClientContext()).toBeUndefined()
  fresh.setClientContext(ctx)
  expect(await asked).toBe(ctx)
  expect(await fresh.clientContext()).toBe(ctx)
})
