import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createPage, hasBrowser, setup, type TestPage } from "../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../utils/app.ts"
import { runnerEnabled, TEST_TIMEOUT } from "./runner.ts"

const FIXTURES = join(import.meta.dir, "../fixtures")

/** Whether the first `h1` reads `text` within 10 s; a client navigation renders after the click resolves. */
export const heading = async (page: TestPage, text: string) => {
  await page.waitFor("h1")
  return page.evaluate<boolean>(`new Promise((resolve) => {
    const end = Date.now() + 10000;
    const check = () => {
      if (document.querySelector("h1")?.textContent?.trim() === ${JSON.stringify(text)}) resolve(true);
      else if (Date.now() > end) resolve(false);
      else setTimeout(check, 20);
    };
    check();
  })`)
}

/** `setup({ browser: true })` of a copy of `conformance-<library>`, then a client navigation through `createPage`. */
export async function createPageSuite(library: string): Promise<void> {
  const enabled = runnerEnabled() && hasBrowser()
  if (enabled) {
    // A fixture has no node_modules of its own: the copy gets the workspace links an installed app has.
    const root = await mkdtemp(join(tmpdir(), `hamur-create-page-${library}-`))
    await cp(join(FIXTURES, `conformance-${library}`), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    setup({ rootDir: root, browser: true })
    afterAll(() => rm(root, { recursive: true, force: true }))
  }

  test.skipIf(!enabled)(
    `conformance-${library}: createPage("/") follows a[href='/about'] on the client with a clean console`,
    async () => {
      const page = await createPage("/")
      try {
        expect(await page.text("h1")).toBe("Home")
        await page.click("a[href='/about']")
        expect(await heading(page, "About")).toBe(true)
        expect(await page.text("h1")).toBe("About")
        expect(new URL(page.url).pathname).toBe("/about")
        expect(
          page.requests
            .filter((request) => request.type === "Document")
            .map((request) => new URL(request.url).pathname),
        ).toEqual(["/"])
        expect(page.problems()).toEqual([])
      } finally {
        await page.close()
      }
    },
    TEST_TIMEOUT,
  )

  test.skipIf(!enabled)(
    `conformance-${library}: back() returns to / and reload() hydrates it again`,
    async () => {
      const page = await createPage("/")
      try {
        await page.click("a[href='/about']")
        expect(await heading(page, "About")).toBe(true)
        await page.back()
        expect(await heading(page, "Home")).toBe(true)
        expect(await page.evaluate("location.pathname")).toBe("/")
        await page.reload()
        expect(await page.text("h1")).toBe("Home")
        expect(page.problems()).toEqual([])
      } finally {
        await page.close()
      }
    },
    TEST_TIMEOUT,
  )
}
