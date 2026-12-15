import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createPage, hasBrowser, setup, type TestPage } from "../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../utils/app.ts"
import { heading } from "./create-page.ts"
import { addPageScripts, COPIED, READ_LOG } from "./page-scripts.ts"
import { TEST_TIMEOUT, WAIT } from "./runner.ts"

// Only the macOS job of check.yml runs this; on Linux every case is skipped and no fixture is built.
const enabled = process.platform === "darwin" && hasBrowser("webkit")

if (enabled) {
  const root = await mkdtemp(join(tmpdir(), "hamur-page-scripts-webkit-"))
  await cp(join(import.meta.dir, "../fixtures/islands-react"), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  await addPageScripts(root, "react")
  setup({ rootDir: root, browser: true })
  afterAll(() => rm(root, { recursive: true, force: true }))
}

async function expectLog(page: TestPage, log: string[]): Promise<void> {
  const end = Date.now() + WAIT
  while (Date.now() < end && (await page.evaluate<string[]>(READ_LOG)).length < log.length) await Bun.sleep(50)
  await Bun.sleep(150)
  expect(await page.evaluate<string[]>(READ_LOG)).toEqual(log)
}

test.skipIf(!enabled)(
  "webkit: a page script runs on a script-free page and an island page, and once for a swap",
  async () => {
    const page = await createPage("/ps-static", { backend: "webkit", wait: "load" })
    try {
      await expectLog(page, ["top", "start /ps-static"])
      await page.click("button[data-copy]")
      expect(await page.evaluate<string | null>(COPIED)).toBe("yes")
      await page.goto("/ps-island", { wait: "load" })
      await expectLog(page, ["top", "start /ps-island"])
      await page.click("a[href='/ps-island-b']")
      expect(await heading(page, "Second island page")).toBe(true)
      await expectLog(page, ["top", "start /ps-island", "stop", "start /ps-island-b"])
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)

test.skipIf(!enabled)(
  "webkit: a hydrated page starts its script after hydration and once for each navigation",
  async () => {
    const page = await createPage("/ps-full", { backend: "webkit" })
    try {
      await expectLog(page, ["top", "start /ps-full"])
      await page.click("a[href='/ps-other']")
      expect(await heading(page, "Other page")).toBe(true)
      await expectLog(page, ["top", "start /ps-full", "stop", "start /ps-other"])
      await page.click("button[data-copy]")
      expect(await page.evaluate<string | null>(COPIED)).toBe("yes")
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)
