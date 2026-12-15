import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createPage, hasBrowser, setup } from "../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../utils/app.ts"
import { heading } from "./create-page.ts"
import { TEST_TIMEOUT } from "./runner.ts"

// Only the macOS job of check.yml runs this; on Linux every case is skipped and no fixture is built.
const enabled = process.platform === "darwin" && hasBrowser("webkit")

if (enabled) {
  const root = await mkdtemp(join(tmpdir(), "hamur-app-hydrate-webkit-"))
  await cp(join(import.meta.dir, "../fixtures/app-hydrate"), root, { recursive: true })
  await linkPackages(root)
  setup({ rootDir: root, browser: true })
  afterAll(() => rm(root, { recursive: true, force: true }))
}

test.skipIf(!enabled)(
  "webkit: an island page by app.hydrate runs its island",
  async () => {
    const page = await createPage("/", { backend: "webkit", wait: "load" })
    try {
      const counted = await page.evaluate<boolean>(`new Promise((resolve) => {
        const end = Date.now() + 10000;
        const check = () => {
          const button = document.getElementById("counter");
          button.click();
          if (!button.textContent.endsWith(" 0")) resolve(true);
          else if (Date.now() > end) resolve(false);
          else setTimeout(check, 50);
        };
        check();
      })`)
      expect(counted).toBe(true)
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)

test.skipIf(!enabled)(
  'webkit: a page with meta.hydrate: "full" navigates to another in the browser',
  async () => {
    const page = await createPage("/editor", { backend: "webkit" })
    try {
      await page.evaluate("window.sameDocument = true")
      await page.click("a[href='/docs/live']")
      expect(await heading(page, "Live APP_HYDRATE_LIVE")).toBe(true)
      expect(await page.evaluate("[location.pathname, window.sameDocument === true]")).toEqual(["/docs/live", true])
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)
