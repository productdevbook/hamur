import { beforeAll, expect } from "bun:test"
import { adminBuilt } from "../utils/cms-admin.ts"
import { adminTest, button, click, NOTICE, open, openEntry, press, serveCms, shows, type } from "./cms-page.ts"
import { browserDescribe, SERVER_TIMEOUT } from "./runner.ts"

const CONTACT = {
  name: "contact",
  type: "data",
  schema: {
    type: "object",
    "x-hamur-cms": "form",
    properties: {
      email: { type: "string", title: "Email" },
      message: { type: "string", "x-hamur-cms": "textarea", title: "Message" },
    },
    required: ["message"],
  },
}
const control = (name: string) => `document.querySelector('[name="${name}"]')`
const SEND = 'document.querySelector("form button")'

browserDescribe("a form of the CMS", () => {
  beforeAll(adminBuilt, SERVER_TIMEOUT)
  const target = serveCms("cms-forms", {
    files: { "app/components/content/CmsForm.ts": 'export { CmsForm as default } from "@hamur/cms/html"\n' },
  })

  adminTest(
    "a visitor sends it without a script, corrects what was refused, and the message is read and deleted in the admin",
    target,
    "ada",
    async (page) => {
      const post = (path: string, body: unknown) =>
        page.evaluate(
          `fetch("/admin/api/${path}", { method: "POST", headers: { "content-type": "application/json" }, body: ${JSON.stringify(JSON.stringify(body))} }).then((answer) => answer.status)`,
        )
      expect(await post("collections", CONTACT)).toBe(201)
      await openEntry(page, "write", [["cms-form", { form: "contact" }]])
      expect(await post("c/posts/write/publish", { version: 1 })).toBe(200)

      await open(page, "/write", "form.cms-form")
      await click(page, control("email"))
      await type(page, "eve@b.test")
      await click(page, control("message"))
      await type(page, " ")
      await click(page, SEND)
      await shows(page, '[...document.querySelectorAll("form strong")].map((one) => one.textContent)', ["Required"])
      await shows(page, `${control("email")}.value`, "eve@b.test")

      await click(page, control("message"))
      await press(page, "Control+a")
      await type(page, "<b>Hello</b>")
      await click(page, SEND)
      await shows(page, 'document.querySelector("h1")?.textContent', "Thank you")
      await click(page, 'document.querySelector("a")')
      await shows(page, 'location.pathname + " " + (document.querySelector("form.cms-form") !== null)', "/write true")

      await open(page, "/admin/c/contact", "[data-message]")
      await shows(page, '[...document.querySelectorAll("[data-message] dd")].map((one) => one.textContent)', [
        "eve@b.test",
        "<b>Hello</b>",
      ])
      await page.evaluate("void (window.confirm = () => true)")
      await click(page, button("Delete all shown"))
      await shows(page, NOTICE, "1 deleted")
      await shows(page, 'document.querySelectorAll("[data-message]").length', 0)
    },
    422,
  )
})
