import { expect, test } from "bun:test"
import { createPage, hasBrowser } from "../../packages/hamur/src/test/index.ts"
import { closeBrowsers } from "../../packages/hamur/src/test/browser/page.ts"
import { runnerEnabled, TEST_TIMEOUT } from "./runner.ts"

// No test app here: a file with one keeps its browser open until teardown, so only this file closes the last page.
async function opensAfterTheLastPageClosed(backend: "webkit" | "chrome"): Promise<void> {
  const first = await createPage(undefined, { backend })
  expect(await first.evaluate("1 + 1")).toBe(2)
  await first.close()
  const second = await createPage(undefined, { backend })
  try {
    expect(await second.evaluate("1 + 1")).toBe(2)
  } finally {
    await second.close()
  }
}

const webkit = process.platform === "darwin" && hasBrowser("webkit")
const chrome = runnerEnabled() && hasBrowser("chrome")

test.skipIf(!webkit)(
  "webkit: a page opens after the last one closed, and after closeBrowsers()",
  async () => {
    await opensAfterTheLastPageClosed("webkit")
    await closeBrowsers()
    await opensAfterTheLastPageClosed("webkit")
    await closeBrowsers()
  },
  TEST_TIMEOUT,
)

test.skipIf(!chrome)(
  "chrome: a page opens after the last one closed, and after closeBrowsers()",
  async () => {
    await opensAfterTheLastPageClosed("chrome")
    await closeBrowsers()
    await opensAfterTheLastPageClosed("chrome")
    await closeBrowsers()
  },
  TEST_TIMEOUT,
)
