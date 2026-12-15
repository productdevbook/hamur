import { expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { sentNotifications } from "./test.ts"

test("sentNotifications outside a test app throws HAMUR_E6817", async () => {
  const target = process.env.HAMUR_TEST_TARGET
  process.env.HAMUR_TEST_TARGET = "none"
  try {
    await expect(sentNotifications()).rejects.toThrow(
      diagnostic(
        {
          code: "HAMUR_E6817",
          message:
            "@hamur/notifications/test: no deliveries to read; call setup() from hamur/test in this file or run the tests with the hamur/test/preload",
        },
        {},
      ),
    )
  } finally {
    if (target === undefined) delete process.env.HAMUR_TEST_TARGET
    else process.env.HAMUR_TEST_TARGET = target
  }
})
