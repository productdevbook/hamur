import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { withUse } from "../utils/config.ts"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT } from "./runner.ts"

const TOOLBAR = `document.querySelector("hamur-devtools")`
const FRAME = `${TOOLBAR}.shadowRoot.querySelector("iframe")`
const DOC = `${FRAME}.contentDocument`
const SHORTCUT = `window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "D", shiftKey: true, altKey: true, bubbles: true }))`
const CUSTOMER = `${DOC}?.querySelector('li[data-customer="u1"]')`
const ACTION = (name: string) => `${DOC}.querySelector('button[data-action="${name}"]')`

const PAGE = (title: string, body: string) => `${
  body.includes("Form(")
    ? `import { Form } from "@hamur/adapter-html"
import { buyPro } from "#server"
`
    : ""
}
export default () => "<main><h1>${title}</h1>" + ${body} + "</main>"
`

const BUY = `import { startCheckout } from "@hamur/polar/server"
import { defineHandler } from "hamur/server"

export const buyPro = defineHandler({ method: "POST", handler: (_, { event }) => startCheckout(event, "pro-monthly") })
`

const SERVER = `import { requireAccess } from "@hamur/polar/middleware"
import { defineServer } from "hamur/server"

export { buyPro } from "./buy.ts"

export default defineServer({ middleware: [{ route: "/report", handler: requireAccess("pro") }] })
`

const withPolar = async (root: string) => {
  const config = join(root, "hamur.config.ts")
  const polar = `polar({ customer: "server/customer.ts", products: { "pro-monthly": { interval: "month", benefits: ["pro"] } } })`
  await Bun.write(
    config,
    withUse(
      (await Bun.file(config).text()).replace(
        `import db from "@hamur/db"`,
        `import db from "@hamur/db"\nimport polar from "@hamur/polar"`,
      ),
      polar,
    ),
  )
  await Bun.write(
    join(root, "server/customer.ts"),
    `export default async () => ({ id: "u1", email: "u1@buyer.test" })\n`,
  )
  await Bun.write(
    join(root, "app/pages/pricing.ts"),
    PAGE("Pricing", `Form({ action: buyPro }, "<button>Buy</button>")`),
  )
  await Bun.write(join(root, "app/pages/account.ts"), PAGE("Account", `""`))
  await Bun.write(join(root, "app/pages/report.ts"), PAGE("Report", `""`))
  await Bun.write(join(root, "server/buy.ts"), BUY)
  const door = join(root, "server/index.ts")
  await Bun.write(door, SERVER + (await Bun.file(door).text()))
}

/** The Polar tab on the html playground fails the payment of what was bought on the fake's page, and the page it opened is gone. */
browserDescribe("devtools polar tab", () => {
  describe("apps/playground/html · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("html", withPolar)), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "html-devtools-polar", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest(
      "a purchase on the fake's page opens a page, and a payment that fails in the tab closes it",
      target,
      async (page) => {
        await page.goto("/report")
        await page.waitForPage("Pricing", "/pricing")
        await page.click("Buy")
        await page.waitFor(page.path, (path) => path.includes("/_hamur/polar/fake/checkout/"), "the fake's checkout")
        await page.click("Pay")
        await page.waitForPage("Account", "/account")
        await page.goto("/report")
        await page.waitForPage("Report", "/report")

        await page.evaluate(SHORTCUT)
        await page.waitFor(
          () => page.evaluate<number>(`${FRAME}?.contentDocument?.querySelector("[data-tabs]") ? 1 : 0`),
          (found) => found === 1,
          "the panel",
        )
        await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/polar"`)
        const shown = await page.waitFor(
          () => page.evaluate<string>(`${CUSTOMER}?.textContent ?? ""`),
          (text) => text.includes("pro-monthly"),
          "the customer with the subscription",
        )
        expect(shown).toContain("active")
        expect(await page.evaluate<string>(`${DOC}.body.textContent`)).not.toContain("buyer.test")

        await page.evaluate(`${ACTION("failPayment")}.click()`)
        await page.waitFor(
          () => page.evaluate<string>(`${CUSTOMER}?.textContent ?? ""`),
          (text) => text.includes("past_due") && text.includes("no access"),
          "the customer without access",
        )
        await page.goto("/report")
        await page.waitForPage("Pricing", "/pricing")
        expect(page.problems()).toEqual([])
      },
      SERVER_TIMEOUT,
    )
  })
})
