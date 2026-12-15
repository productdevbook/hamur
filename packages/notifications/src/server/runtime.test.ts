import { expect, mock, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { deliver, type DeliverDeps } from "./deliver.ts"

mock.module("#hamur/notifications/config", () => ({
  queue: false,
  webhook: undefined,
  notifications: {},
  loadMail: undefined,
  loadDatabase: undefined,
  loadBroadcast: undefined,
  loadRecord: undefined,
  recordFile: "",
}))
const { deliverDeps, useInbox } = await import("./runtime.ts")

const recipient = { type: "User", id: "7" }

test("an inbox call without a notification that has the database channel throws HAMUR_E6813", async () => {
  await expect(useInbox("listNotifications")).rejects.toThrow(
    diagnostic(
      { code: "HAMUR_E6813", message: "listNotifications needs a notification with the database channel" },
      {},
    ),
  )
})

test("a name that is no file of server/notifications throws HAMUR_E6814", async () => {
  await expect(deliverDeps.load("missing")).rejects.toThrow(
    diagnostic({ code: "HAMUR_E6814", message: 'Notification "missing" not found (notifications: none)' }, {}),
  )
})

test("the mail channel without @hamur/mail throws HAMUR_E6804", async () => {
  await expect(deliverDeps.deliverMail({} as never, { id: "1", queued: false }, { error() {} })).rejects.toThrow(
    diagnostic({ code: "HAMUR_E6804", message: "the mail channel needs @hamur/mail in modules" }, {}),
  )
})

test("a channel function that gives nothing throws HAMUR_E6812", async () => {
  const deps = { load: async () => ({ webhook: () => undefined }) } as unknown as DeliverDeps
  await expect(
    deliver(deps, { id: "1", name: "invoice-paid", channel: "webhook", to: recipient, input: {} } as never, false, {
      error() {},
    }),
  ).rejects.toThrow(
    diagnostic({ code: "HAMUR_E6812", message: "webhook() of the notification gave nothing to send" }, {}),
  )
})
