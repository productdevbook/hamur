import { afterEach, beforeEach, expect, test } from "bun:test"
import { configureAppKey } from "../../../hamur/src/server/crypto/app-key.ts"
import type { Delivery } from "../types.ts"
import { packDelivery, unpackDelivery } from "./queue.ts"

const useKey = (fill: string | undefined) =>
  configureAppKey(fill && btoa(fill.repeat(32)), { dev: false, warn: () => {} })
beforeEach(() => useKey("k"))
afterEach(() => useKey(undefined))

const delivery: Omit<Delivery, "webhook"> = {
  id: "d1",
  name: "invoice-paid",
  channel: "webhook",
  to: { type: "Tenant", id: "9" },
  input: { invoiceId: "1" },
}
const webhook = { url: "https://hooks.example.com/t0ken", secret: "whsec_c2VjcmV0" }

test("the queue's record shows neither the secret nor the URL of a recipient's webhook", async () => {
  const packed = await packDelivery({ ...delivery, webhook })
  expect(JSON.stringify(packed)).not.toMatch(/whsec_|t0ken/)
  expect(await unpackDelivery(packed)).toEqual({ ...delivery, webhook })
  expect(await packDelivery(delivery)).toEqual(delivery)
})

test("a webhook queued under a key that is gone fails with its reason", async () => {
  const packed = await packDelivery({ ...delivery, webhook })
  useKey("n")
  await expect(unpackDelivery(packed)).rejects.toThrow("the recipient's webhook was queued under another HAMUR_KEY")
})
