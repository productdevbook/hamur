import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createPage, hasBrowser, setup } from "../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../utils/app.ts"
import { TEST_TIMEOUT } from "./runner.ts"

// Only the macOS job of check.yml runs this; on Linux every case is skipped and no fixture is built.
const enabled = process.platform === "darwin" && hasBrowser("webkit")

if (enabled) {
  const root = await mkdtemp(join(tmpdir(), "hamur-scroll-webkit-"))
  await cp(join(import.meta.dir, "../fixtures/scroll-html"), root, { recursive: true })
  await linkPackages(root)
  setup({ rootDir: root, browser: true })
  afterAll(() => rm(root, { recursive: true, force: true }))
}

interface Frame {
  y: number
  height: number
  view: number
}

test.skipIf(!enabled)(
  "webkit: a reloaded page is at its scroll position in every frame once the document is tall enough",
  async () => {
    const page = await createPage("/tall", { backend: "webkit" })
    try {
      await page.evaluate("scrollTo(0, 300)")
      for (let tries = 0; tries < 100 && (await page.evaluate<number>("scrollY")) !== 300; tries++) await Bun.sleep(50)
      await page.reload()
      await Bun.sleep(300)
      const frames = await page.evaluate<Frame[]>("window.__frames")
      const tall = frames.filter((frame) => frame.height - frame.view >= 300)
      expect(tall.length).toBeGreaterThan(0)
      expect(tall.filter((frame) => frame.y !== 300)).toEqual([])
      expect(page.problems()).toEqual([])
    } finally {
      await page.close()
    }
  },
  TEST_TIMEOUT,
)
