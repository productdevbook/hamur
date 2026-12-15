import { expect, mock, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"

mock.module("#hamur/mail/config", () => ({
  baseURL: "/",
  dev: false,
  reuse: false,
  siteUrl: null,
  transport: undefined,
  transports: {},
}))
const { transmitDeps } = await import("./runtime.ts")

test("a run without mail.transport throws HAMUR_E6713 when it first sends", async () => {
  await expect(transmitDeps.open()).rejects.toThrow(
    diagnostic({ code: "HAMUR_E6713", message: "@hamur/mail has no mail.transport in this run" }, {}),
  )
})
