import { afterAll } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { hasBrowser, setup, type TestPage } from "../../packages/hamur/src/test/index.ts"
import { linkPackages } from "../utils/app.ts"
import { runnerEnabled } from "./runner.ts"

const FIXTURES = join(import.meta.dir, "../fixtures")

/** Whether `createPage` can run: the browser runner is on and a browser is installed. */
export const qwikPagesEnabled = (): boolean => runnerEnabled() && hasBrowser()

/** `setup({ browser: true })` of a copy of `tests/fixtures/<fixture>`, which has no `node_modules` of its own. */
export async function setupQwikFixture(fixture: string): Promise<void> {
  if (!qwikPagesEnabled()) return
  const root = await mkdtemp(join(tmpdir(), `hamur-create-page-${fixture}-`))
  await cp(join(FIXTURES, fixture), root, {
    recursive: true,
    filter: (source) => !/(^|\/)(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  setup({ rootDir: root, browser: true })
  afterAll(() => rm(root, { recursive: true, force: true }))
}

/** The text of `selector` once it reads `text`, or what it read when 10 s passed. */
export async function textBecomes(page: TestPage, selector: string, text: string): Promise<string> {
  const end = Date.now() + 10_000
  let seen = ""
  while (Date.now() < end) {
    seen = await page.text(selector).catch(() => "")
    if (seen === text) break
    await Bun.sleep(50)
  }
  return seen
}
