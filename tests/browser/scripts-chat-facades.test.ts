import { afterAll, beforeAll, describe, expect } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { pagePath, type ConformanceLibrary } from "../conformance/module-runner.ts"
import {
  browserDescribe,
  browserTest,
  editFile,
  LIBRARIES,
  previewChanged,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"
import { withUse } from "../utils/config.ts"

const CHAT_LIBRARIES = (["react", "html"] as const satisfies readonly ConformanceLibrary[]).filter((library) =>
  LIBRARIES.includes(library),
)

const VENDORS = {
  intercom: {
    page: "facade-intercom",
    title: "Facade Intercom",
    component: "IntercomFacade",
    prop: "appId",
    id: "abc123",
    hosts: ["widget.intercom.io", "js.intercomcdn.com", "api-iam.intercom.io"],
  },
  crisp: {
    page: "facade-crisp",
    title: "Facade Crisp",
    component: "CrispFacade",
    prop: "websiteId",
    id: "11111111-2222-3333-4444-555555555555",
    hosts: ["client.crisp.chat"],
  },
} as const

/** A page with one bubble facade between two paragraphs. */
function pages(library: ConformanceLibrary): Record<string, string> {
  const entry = `@hamur/scripts/${library}`
  const files: Record<string, string> = {}
  for (const { page, title, component, prop, id } of Object.values(VENDORS)) {
    files[pagePath(library, page)] =
      library === "html"
        ? `import { ${component} } from "${entry}";

export default function Page(): string {
  return \`<main><h1>${title}</h1><p>Before the chat</p>\${${component}({ ${prop}: "${id}" })}<p id="after">After the chat</p></main>\`;
}
`
        : `import { ${component} } from "${entry}";

export default function Page() {
  return <main><h1>${title}</h1><p>Before the chat</p><${component} ${prop}="${id}" /><p id="after">After the chat</p></main>;
}
`
  }
  return files
}

/** A fake widget: it replaces the bootstrap queue the way the real one does and keeps each call. */
const INTERCOM_WIDGET = `window.__intercom = []; window.Intercom = function () { window.__intercom.push(Array.from(arguments)); };`
const CRISP_WIDGET = `window.__crisp = []; window.$crisp = { push(command) { window.__crisp.push(command); } };`

type Stub = { type: string; body: string }

/** Answers every request to another origin: a host with a stub gets it, any other fails loudly, so nothing reaches the internet. */
async function stubExternal(page: Page, stubs: Record<string, Stub>): Promise<void> {
  page.session.on("Fetch.requestPaused", (params) => {
    const url = new URL(params.request.url)
    if (url.origin === page.origin || !/^https?:$/.test(url.protocol))
      return void page.session.send("Fetch.continueRequest", { requestId: params.requestId }).catch(() => {})
    const stub = stubs[url.hostname]
    if (!stub)
      return void page.session
        .send("Fetch.failRequest", { requestId: params.requestId, errorReason: "ConnectionRefused" })
        .catch(() => {})
    void page.session
      .send("Fetch.fulfillRequest", {
        requestId: params.requestId,
        responseCode: 200,
        responseHeaders: [
          { name: "Content-Type", value: stub.type },
          { name: "Access-Control-Allow-Origin", value: "*" },
        ],
        body: Buffer.from(stub.body).toString("base64"),
      })
      .catch(() => {})
  })
  await page.session.send("Fetch.enable", { patterns: [{ urlPattern: "*" }] })
}

const vendorRequests = (page: Page, hosts: readonly string[]) =>
  page.requests.filter((url) => hosts.includes(new URL(url).hostname))

const bubble = (page: Page) =>
  page.evaluate<{ tag: string; label: string | null; position: string; right: number; bottom: number }>(`(() => {
    const button = document.querySelector("[data-hamur-facade] button");
    const root = button.closest("[data-hamur-facade]");
    const rect = root.getBoundingClientRect();
    return { tag: button.tagName, label: button.getAttribute("aria-label"), position: getComputedStyle(root).position, right: document.documentElement.clientWidth - rect.right, bottom: document.documentElement.clientHeight - rect.bottom };
  })()`)

const state = (page: Page) =>
  page.evaluate<{ buttons: number; shown: boolean }>(`({
    buttons: document.querySelectorAll("[data-hamur-facade] button").length,
    shown: [...document.querySelectorAll("[data-hamur-facade]")].some((root) => getComputedStyle(root).display !== "none"),
  })`)

browserDescribe("@hamur/scripts chat facades", () => {
  for (const library of CHAT_LIBRARIES) {
    describe(`conformance-${library} · preview with the chat facades`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "scripts-chat-facades", async (root) => {
          await editFile(
            root,
            "hamur.config.ts",
            (config) => 'import scripts from "@hamur/scripts";\n' + withUse(config, "scripts()"),
          )
          for (const [path, content] of Object.entries(pages(library))) {
            await mkdir(dirname(join(root, path)), { recursive: true })
            await writeFile(join(root, path), content)
          }
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-scripts-chat-facades`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      const stubs: Record<string, Stub> = {
        "widget.intercom.io": { type: "text/javascript", body: INTERCOM_WIDGET },
        "client.crisp.chat": { type: "text/javascript", body: CRISP_WIDGET },
      }

      browserTest(
        "an IntercomFacade makes no Intercom request before the click, then opens the widget once and the button is removed",
        target,
        async (page) => {
          const { page: path, title, hosts } = VENDORS.intercom
          await stubExternal(page, stubs)
          await page.goto(`/${path}`)
          await page.waitForPage(title, `/${path}`)
          await page.settle()
          await Bun.sleep(500)
          expect(await bubble(page)).toEqual({
            tag: "BUTTON",
            label: "Open chat",
            position: "fixed",
            right: 20,
            bottom: 20,
          })
          expect(vendorRequests(page, hosts)).toEqual([])
          expect(await page.evaluate<boolean>(`window.__intercom === undefined`)).toBe(true)

          await page.click("💬")
          await page.waitFor(
            () => page.evaluate<number>(`(window.__intercom ?? []).length`),
            (calls) => calls > 0,
            "the widget to open",
          )
          await Bun.sleep(300)

          expect(vendorRequests(page, hosts).map((url) => new URL(url).href)).toEqual([
            "https://widget.intercom.io/widget/abc123",
          ])
          expect(await page.evaluate<unknown[]>(`window.__intercom`)).toEqual([["show"]])
          expect(await state(page)).toEqual({ buttons: 0, shown: false })
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "a CrispFacade makes no Crisp request before the click, then opens the chatbox once and the button is removed",
        target,
        async (page) => {
          const { page: path, title, hosts } = VENDORS.crisp
          await stubExternal(page, stubs)
          await page.goto(`/${path}`)
          await page.waitForPage(title, `/${path}`)
          await page.settle()
          await Bun.sleep(500)
          expect(await bubble(page)).toEqual({
            tag: "BUTTON",
            label: "Open chat",
            position: "fixed",
            right: 20,
            bottom: 20,
          })
          expect(vendorRequests(page, hosts)).toEqual([])
          expect(await page.evaluate<boolean>(`window.__crisp === undefined`)).toBe(true)

          await page.click("💬")
          await page.waitFor(
            () => page.evaluate<number>(`(window.__crisp ?? []).length`),
            (calls) => calls > 0,
            "the chatbox to open",
          )
          await Bun.sleep(300)

          expect(vendorRequests(page, hosts).map((url) => new URL(url).href)).toEqual([
            "https://client.crisp.chat/l.js",
          ])
          expect(await page.evaluate<unknown[]>(`window.__crisp`)).toEqual([["do", "chat:open"]])
          expect(await state(page)).toEqual({ buttons: 0, shown: false })
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})
