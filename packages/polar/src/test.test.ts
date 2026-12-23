import { expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { HAMUR_E7225 } from "./diagnostics/HAMUR_E7225.ts"
import { fakePolar } from "./test.ts"

test("fakePolar outside a test app throws HAMUR_E7225", async () => {
  const target = process.env.HAMUR_TEST_TARGET
  process.env.HAMUR_TEST_TARGET = "none"
  try {
    await expect(fakePolar.pay("u1", "handbook")).rejects.toThrow(diagnostic(HAMUR_E7225, {}))
  } finally {
    if (target === undefined) delete process.env.HAMUR_TEST_TARGET
    else process.env.HAMUR_TEST_TARGET = target
  }
})
