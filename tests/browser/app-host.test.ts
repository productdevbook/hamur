import { afterAll, beforeAll, describe, expect } from "bun:test"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { compileLibrary } from "../../packages/adapter-qwik/src/library.ts"
import { browserDescribe, browserTest, editFile, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const QWIK_ADAPTER = join(import.meta.dir, "../../packages/adapter-qwik")

/** `qwik-build`'s component library, compiled into the copy as the library's own package. */
async function installBadge(root: string): Promise<void> {
  const compiled = await compileLibrary(join(root, "qwik-badge"), QWIK_ADAPTER)
  const dist = join(root, "node_modules/qwik-badge/dist")
  await mkdir(dist, { recursive: true })
  await writeFile(
    join(root, "node_modules/qwik-badge/package.json"),
    await readFile(join(root, "qwik-badge/package.json")),
  )
  await writeFile(join(dist, "badge.qwik.mjs"), compiled.get(join(root, "qwik-badge/src/badge.tsx"))!)
}

/** Qwik's client starts on the first event, so its page is settled by the load event alone. */
const APPS = [
  { fixture: "qwik-build", prepare: installBadge, settles: false, rule: "hamur-app{display:contents}" },
  {
    fixture: "layout-angular",
    prepare: async () => {},
    settles: true,
    rule: "hamur-app:not(hamur-island > hamur-app){display:contents}",
  },
]

/** Records every `securitypolicyviolation` of the page, from before its first script runs. */
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `window.__csp = []; document.addEventListener("securitypolicyviolation", (event) => window.__csp.push(event.violatedDirective + " " + event.blockedURI), true);`,
  })
  return () => page.evaluate<string[]>("window.__csp")
}

browserDescribe("<hamur-app> is no box of its own", () => {
  for (const { fixture, prepare, settles, rule } of APPS) {
    describe(`${fixture} · server.csp with nonces`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      const target = {
        label: `${fixture}-app-host`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      beforeAll(async () => {
        server = await previewFixture(fixture, "app-host", async (root) => {
          await prepare(root)
          await editFile(root, "hamur.config.ts", (source) =>
            source.replace(
              "export default defineConfig(() => ({",
              "export default defineConfig(() => ({\n  server: { csp: {} },",
            ),
          )
        })
      }, SERVER_TIMEOUT)
      afterAll(() => void server?.stop())

      browserTest(
        "a flex column body whose layout's main has flex: 1 ends at the viewport's bottom, with no CSP violation",
        target,
        async (page) => {
          const violations = await watchViolations(page)
          await (settles ? page.goto("/column") : page.gotoScriptFree("/column"))
          expect(await page.evaluate<string>(`getComputedStyle(document.querySelector("hamur-app")).display`)).toBe(
            "contents",
          )
          const gap = await page.evaluate<number>(
            `window.innerHeight - document.querySelector("main").getBoundingClientRect().bottom`,
          )
          expect(Math.abs(gap)).toBeLessThan(1)
          expect(await page.evaluate<boolean>(`document.querySelector("hamur-app").hasAttribute("style")`)).toBe(false)
          expect(await violations()).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("the document's head holds the style with the request's nonce", target, async () => {
        const html = await (await fetch(`${server!.origin}/column`, { headers: { accept: "text/html" } })).text()
        const nonce = /<meta property="csp-nonce" nonce="([^"]+)">/.exec(html)?.[1]
        expect(nonce).toBeDefined()
        expect(html).toContain(`<style nonce="${nonce}" data-hamur-head="s">${rule}</style>`)
      })
    })
  }
})
