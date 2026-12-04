import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT } from "./runner.ts"

const TOOLBAR = `document.querySelector("hamur-devtools")`
const FRAME = `${TOOLBAR}.shadowRoot.querySelector("iframe")`
const DOC = `${FRAME}.contentDocument`
const SHORTCUT = `window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "D", shiftKey: true, altKey: true, bubbles: true }))`
const SUBJECT = "Welcome Ada"
const ITEM = `${DOC}.querySelector("li[data-name] button")`
const MAIL_FRAME = `${DOC}.querySelector('iframe[title="Message HTML"]')`
const PART = (name: string) => `${DOC}.querySelector('button[data-part="${name}"]')`
const PROPS = `${DOC}.querySelector('textarea[aria-label="Props (JSON)"]')`
const RENDER = `[...${DOC}.querySelectorAll("button")].find((button) => button.textContent === "Render")`
const COUNT = `fetch("/_hamur/devtools/api/rpc/mail:list", { method: "POST" }).then((response) => response.json()).then((answer) => answer.result.messages.length)`

const WELCOME = `export default function Welcome(props: { name: string }): string {
  return \`<div><h1>Welcome, \${props.name}</h1></div>\`
}
`

const SEND = `import { defineHandler } from "hamur/server";
import { sendMail } from "@hamur/mail/server";

export const postApiSendMail = defineHandler({
  route: "/api/send-mail",
  method: "POST",
  raw: true,
  handler: () =>
    sendMail({ to: "ada@example.dev", subject: ${JSON.stringify(SUBJECT)}, template: "Welcome", props: { name: "Ada" } }),
});
`

const withMail = async (root: string) => {
  const config = await Bun.file(join(root, "hamur.config.ts")).text()
  await Bun.write(
    join(root, "hamur.config.ts"),
    config
      .replace(`import db from "@hamur/db"`, `import db from "@hamur/db"\nimport mail from "@hamur/mail"`)
      .replace("modules: [devtools,", "modules: [mail, devtools,")
      .replace(`  framework: "html",`, `  framework: "html",\n  mail: { from: "Acme <hello@example.dev>" },`),
  )
  await Bun.write(join(root, "app/mail/Welcome.ts"), WELCOME)
  await Bun.write(join(root, "server/send-mail.ts"), SEND)
  const door = await Bun.file(join(root, "server/index.ts")).text()
  await Bun.write(join(root, "server/index.ts"), `${door}export { postApiSendMail } from "./send-mail.ts";\n`)
}

/** The mail tab on the html playground lists a sent message, shows its HTML in a sandboxed frame and renders a template without sending. */
browserDescribe("devtools mail tab", () => {
  describe("apps/playground/html · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("html", withMail)), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "html-devtools-mail", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest(
      "a sent message is listed with its subject, opens in a sandboxed frame, and a template renders without a new message",
      target,
      async (page) => {
        await page.goto("/")
        await page.waitFor(
          () => page.evaluate<number>(`document.querySelectorAll("hamur-devtools").length`),
          (count) => count === 1,
          "the toolbar",
        )
        const sent = await fetch(`${server.origin}/api/send-mail`, {
          method: "POST",
          headers: { origin: server.origin },
        })
        expect(sent.status).toBe(200)

        await page.evaluate(SHORTCUT)
        await page.waitFor(
          () => page.evaluate<number>(`${FRAME}?.contentDocument?.querySelector("[data-tabs]") ? 1 : 0`),
          (found) => found === 1,
          "the panel",
        )
        await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/mail"`)
        await page.waitFor(
          () => page.evaluate<string>(`${ITEM}?.textContent ?? ""`),
          (text) => text.includes(SUBJECT),
          "the sent message in the list",
        )

        await page.evaluate(`${ITEM}.click()`)
        await page.waitFor(
          () => page.evaluate<string>(`${MAIL_FRAME}?.srcdoc ?? ""`),
          (html) => html.includes("Welcome, Ada"),
          "the message HTML",
        )
        expect(await page.evaluate<string | null>(`${MAIL_FRAME}.getAttribute("sandbox")`)).toBe("")
        expect(await page.evaluate<string>(`${MAIL_FRAME}.srcdoc`)).toContain("default-src 'none'")
        expect(await page.evaluate<number>(COUNT)).toBe(1)

        await page.evaluate(`${PART("templates")}.click()`)
        await page.waitFor(
          () => page.evaluate<number>(`${PROPS} ? 1 : 0`),
          (found) => found === 1,
          "the props box",
        )
        await page.evaluate(
          `(() => { const area = ${PROPS}; area.value = '{"name":"Grace"}'; area.dispatchEvent(new Event("input")); ${RENDER}.click(); })()`,
        )
        await page.waitFor(
          () => page.evaluate<string>(`${MAIL_FRAME}?.srcdoc ?? ""`),
          (html) => html.includes("Welcome, Grace"),
          "the rendered template",
        )
        expect(await page.evaluate<string | null>(`${MAIL_FRAME}.getAttribute("sandbox")`)).toBe("")
        expect(await page.evaluate<number>(COUNT)).toBe(1)
        expect(page.problems()).toEqual([])
      },
      SERVER_TIMEOUT,
    )
  })
})
