import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createPage, hasBrowser, setup } from "../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../utils/app.ts"
import { TEST_TIMEOUT } from "./runner.ts"

// Only the macOS job of check.yml runs this; on Linux every case is skipped and no fixture is built.
const enabled = process.platform === "darwin" && hasBrowser("webkit")

interface Frame {
  y: number
  height: number
  view: number
}

/** Serves `tests/fixtures/scroll-html`, under `appId` when given, and reloads its tall page at 300 px. */
export async function testReload(title: string, appId?: string): Promise<void> {
  if (enabled) {
    const root = await mkdtemp(join(tmpdir(), "hamur-scroll-webkit-"))
    await cp(join(import.meta.dir, "../fixtures/scroll-html"), root, { recursive: true })
    if (appId)
      await writeFile(
        join(root, "hamur.config.ts"),
        `import { defineConfig } from "hamur"\n\nexport default defineConfig(() => ({ framework: "html", appId: ${JSON.stringify(appId)} }))\n`,
      )
    await linkPackages(root)
    setup({ rootDir: root, browser: true })
    afterAll(() => rm(root, { recursive: true, force: true }))
  }
  test.skipIf(!enabled)(
    title,
    async () => {
      // The wait for hydration reads the default app's history key.
      const page = await createPage("/tall", { backend: "webkit", wait: "load" })
      const started = `Boolean(history.state?.${appId ?? "hamur"}Key)`
      try {
        for (let tries = 0; tries < 100 && !(await page.evaluate<boolean>(started)); tries++) await Bun.sleep(50)
        expect(await page.evaluate<boolean>(started)).toBe(true)
        await page.evaluate("scrollTo(0, 300)")
        for (let tries = 0; tries < 100 && (await page.evaluate<number>("scrollY")) !== 300; tries++)
          await Bun.sleep(50)
        await page.reload()
        await Bun.sleep(300)
        const frames = await page.evaluate<Frame[]>("window.__frames")
        const tall = frames.filter((frame) => frame.height - frame.view >= 300)
        expect(tall.length).toBeGreaterThan(0)
        expect(tall.filter((frame) => frame.y !== 300)).toEqual([])
        expect(await page.evaluate<string>("history.scrollRestoration")).toBe(appId ? "auto" : "manual")
        expect(page.problems()).toEqual([])
      } finally {
        await page.close()
      }
    },
    TEST_TIMEOUT,
  )
}
