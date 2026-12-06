import { afterAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { planLargeApp, type PlannedRoute } from "../../bench/large-app/plan.ts"
import { writeLargeApp } from "../../bench/large-app/write.ts"
import { createPage, hasBrowser, setup } from "../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../utils/app.ts"
import { heading } from "./create-page.ts"
import { runnerEnabled, TEST_TIMEOUT } from "./runner.ts"

type Framework = "react" | "vue"

const CHECK_SIZE = 150
const REPO = join(import.meta.dir, "../..")
const COUNTER = `[...document.querySelectorAll("button")].find((button) => /^Count \\d+$/.test(button.textContent.trim()))`

const enabled = runnerEnabled() && hasBrowser()

async function generate(framework: Framework): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), `hamur-large-app-${framework}-`))
  await writeLargeApp(root, planLargeApp(CHECK_SIZE, 1, framework))
  await linkPackages(root)
  await symlink(join(REPO, "node_modules/graphql"), join(root, "node_modules/graphql"))
  return root
}

export async function largeAppSuite(framework: Framework): Promise<void> {
  const root = enabled ? await generate(framework) : undefined
  if (root) afterAll(() => rm(root, { recursive: true, force: true }))

  describe(`the large app, ${framework}, ${CHECK_SIZE} files`, () => {
    const plan = planLargeApp(CHECK_SIZE, 1, framework)
    const pages = plan.routes.filter(
      (route) => route.kind === "page" && route.path !== "/fr" && !route.path.startsWith("/fr/"),
    )
    const wanted: Array<(route: PlannedRoute) => boolean> = [
      (route) => route.mode === "static" && route.path !== "/",
      (route) => route.mode === "param",
      (route) => route.mode === "catch-all",
      (route) => route.mode === "params",
      (route) => route.mode === "data",
      (route) => route.role === "deep",
      (route) => route.path === "/",
    ]
    const opened = [...new Set([...wanted.flatMap((match) => pages.find(match) ?? []), ...pages])].slice(0, 5)
    const home = pages.find((route) => route.path === "/")!

    if (root) setup({ rootDir: root, browser: true })

    for (const route of opened)
      test.skipIf(!enabled)(
        `${route.path} hydrates with a clean console and its counter counts`,
        async () => {
          const page = await createPage(route.path, { wait: "hydration" })
          try {
            expect(await heading(page, route.marker)).toBe(true)
            await page.evaluate(`${COUNTER}.click()`)
            await page.waitFor("main")
            expect(
              await page.evaluate<boolean>(`new Promise((resolve) => {
                const end = Date.now() + 10000;
                const check = () => {
                  if (${COUNTER}?.textContent.trim() === "Count 1") resolve(true);
                  else if (Date.now() > end) resolve(false);
                  else setTimeout(check, 20);
                };
                check();
              })`),
            ).toBe(true)
            expect(page.problems()).toEqual([])
          } finally {
            await page.close()
          }
        },
        TEST_TIMEOUT,
      )

    test.skipIf(!enabled)(
      "a Link of the layout navigates to another planned page",
      async () => {
        const page = await createPage(opened[0]!.path, { wait: "hydration" })
        try {
          await page.click("a[href='/']")
          expect(await heading(page, home.marker)).toBe(true)
          expect(new URL(page.url).pathname).toBe("/")
          expect(page.problems()).toEqual([])
        } finally {
          await page.close()
        }
      },
      TEST_TIMEOUT,
    )
  })
}
