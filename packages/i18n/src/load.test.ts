import { expect, test } from "bun:test"
import { loadRuntime } from "./runtime/locale.ts"
import { useTranslation } from "./load.ts"

test("useTranslation before the app plugin ran throws HAMUR_E5837", async () => {
  const kept = loadRuntime.current
  delete loadRuntime.current
  try {
    await expect(useTranslation({} as never)).rejects.toMatchObject({ code: "HAMUR_E5837" })
  } finally {
    if (kept) loadRuntime.current = kept
  }
})
