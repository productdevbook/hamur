import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT, type Page } from "./runner.ts"

const TOOLBAR = `document.querySelector("hamur-devtools")`
const FRAME = `${TOOLBAR}.shadowRoot.querySelector("iframe")`
const DOC = `${FRAME}.contentDocument`
const SHORTCUT = `window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "D", shiftKey: true, altKey: true, bubbles: true }))`
const PATH = "/config-tab"
const PUBLIC_ROW = `${DOC}.querySelector('[data-section="public"] tr[data-path="public.greeting"]')`
const PRIVATE_ROW = `${DOC}.querySelector('[data-section="private"] tr[data-path="databaseUrl"]')`

const PAGE = `import { useRuntimeConfig } from "@hamur/adapter-html";

export default function ConfigTab(): string {
  return \`<main><h1>Greeting: \${String(useRuntimeConfig().public.greeting)}</h1></main>\`;
}
`

const withConfigPage = async (root: string) => {
  const config = await Bun.file(join(root, "hamur.config.ts")).text()
  await Bun.write(
    join(root, "hamur.config.ts"),
    config.replace(
      `framework: "html",`,
      `framework: "html", runtimeConfig: { databaseUrl: "postgres://browser-secret", apiSecret: "browser-api-secret", public: { greeting: "hello" } },`,
    ),
  )
  await Bun.write(join(root, "app/pages/config-tab.ts"), PAGE)
}

const greeting = (page: Page, text: string) =>
  page.waitFor(
    () => page.heading(),
    (heading) => heading === `Greeting: ${text}`,
    `the page greeting ${text}`,
  )

/** The Config tab on the html playground: masking in the answer itself, reveal, and a public edit that lives until hamur dev restarts. */
browserDescribe("devtools Config tab", () => {
  describe("apps/playground/html · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("html", withConfigPage)), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "html-devtools-config", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest(
      "private values are masked in api/config, a click reveals one, and an edited public value reaches the next page load until a restart",
      target,
      async (page) => {
        const answer = await (await fetch(`${server.origin}/_hamur/devtools/api/config`)).text()
        expect(answer).not.toContain("browser-secret")
        expect(answer).not.toContain("browser-api-secret")
        expect(
          (JSON.parse(answer) as { runtimeConfig: { private: Record<string, string> } }).runtimeConfig.private,
        ).toEqual({ databaseUrl: "••••", apiSecret: "[redacted]" })
        expect(await (await fetch(`${server.origin}/_hamur/devtools/api/config/reveal?path=apiSecret`)).json()).toEqual(
          { value: "[redacted]" },
        )

        await page.goto(PATH)
        await greeting(page, "hello")
        await page.waitFor(
          () => page.evaluate<number>(`document.querySelectorAll("hamur-devtools").length`),
          (count) => count === 1,
          "the toolbar",
        )
        await page.evaluate(SHORTCUT)
        await page.waitFor(
          () => page.evaluate<number>(`${FRAME}?.contentDocument?.querySelector("[data-tabs]") ? 1 : 0`),
          (found) => found === 1,
          "the panel",
        )
        await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/config"`)
        await page.waitFor(
          () => page.evaluate<string>(`${PUBLIC_ROW}?.querySelector("input").value ?? ""`),
          (value) => value === '"hello"',
          "the public row",
        )
        expect(await page.evaluate<string>(`${PRIVATE_ROW}.querySelector('[data-col="value"]').textContent`)).toBe(
          "•••• Reveal",
        )

        await page.evaluate(`${PRIVATE_ROW}.querySelector("button[data-reveal]").click()`)
        await page.waitFor(
          () => page.evaluate<string>(`${PRIVATE_ROW}.querySelector('[data-col="value"]').textContent`),
          (value) => value === "postgres://browser-secret",
          "the revealed value",
        )

        await page.evaluate(
          `(() => { const row = ${PUBLIC_ROW}; row.querySelector("input").value = '"bonjour"'; row.querySelector("form").requestSubmit(); })()`,
        )
        await page.waitFor(
          () => page.evaluate<string>(`${PUBLIC_ROW}.dataset.saved === undefined ? "" : "saved"`),
          (saved) => saved === "saved",
          "the saved edit",
        )
        await page.goto(PATH)
        await greeting(page, "bonjour")
        expect(page.problems()).toEqual([])

        // The open page's HMR client reloads it on reconnect, which races the navigation below.
        await page.session.send("Page.navigate", { url: "about:blank" })
        await server.restart()
        await page.goto(PATH)
        await greeting(page, "hello")
      },
      SERVER_TIMEOUT,
    )
  })
})
