import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createPage, hasBrowser, setup, type TestPage } from "../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../utils/app.ts"
import { heading } from "./create-page.ts"
import { READ_STYLES, stylesOf } from "./page-styles.ts"
import { TEST_TIMEOUT } from "./runner.ts"

// Only the macOS job of check.yml runs this; on Linux every case is skipped and no fixture is built.
const enabled = process.platform === "darwin" && hasBrowser("webkit")

if (enabled) {
  const root = await mkdtemp(join(tmpdir(), "hamur-page-styles-webkit-"))
  await cp(join(import.meta.dir, "../fixtures/page-styles-vue"), root, { recursive: true })
  await linkPackages(root)
  setup({ rootDir: root, browser: true })
  afterAll(() => rm(root, { recursive: true, force: true }))
}

const styles = (page: TestPage) => page.evaluate<ReturnType<typeof stylesOf>>(READ_STYLES)

test.skipIf(!enabled)(
  "webkit: an island page has its components' styles",
  async () => {
    const page = await createPage("/", { backend: "webkit", wait: "load" })
    try {
      expect(await styles(page)).toEqual(stylesOf("vue", "Home"))
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)

test.skipIf(!enabled)(
  "webkit: a server-only page has its components' styles, loaded and after a client navigation",
  async () => {
    const page = await createPage("/terms", { backend: "webkit" })
    try {
      expect(await styles(page)).toEqual(stylesOf("vue", "Terms"))
      await page.goto("/plain")
      await page.click("a[href='/terms']")
      expect(await heading(page, "Terms HAMUR_SERVER_PAGE_MARKER")).toBe(true)
      expect(await styles(page)).toEqual(stylesOf("vue", "Terms"))
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)
