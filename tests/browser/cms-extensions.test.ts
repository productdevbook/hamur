import { beforeAll, expect } from "bun:test"
import { adminBuilt } from "../utils/cms-admin.ts"
import { adminTest, click, openEntry, open, saved, serveCms, shows } from "./cms-page.ts"
import { browserDescribe, SERVER_TIMEOUT } from "./runner.ts"

const FILES = {
  "content.config.ts": `import { defineCollection, defineContentConfig } from "@hamur/content"

const json = {
  type: "object",
  properties: {
    title: { type: "string" },
    tint: { type: "string", title: "Tint", "x-hamur-cms": "acme-color" },
  },
}
const schema = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value: unknown) => ({ value }),
    jsonSchema: { input: () => json, output: () => json },
  },
}
export default defineContentConfig({
  collections: { posts: defineCollection({ type: "page", store: "db", schema: schema as never }) },
})
`,
  "cms/shop.ts": `import { defineCmsExtension } from "@hamur/cms/client"

export default defineCmsExtension({
  name: "acme-shop",
  fields: { "acme-color": { label: "Color", element: () => import("./color-field.ts") } },
  pages: [{ path: "acme-stock", title: "Stock", element: () => import("./stock-page.ts") }],
})
`,
  "cms/color-field.css": "input.acme-color { width: 123px; }\n",
  "cms/color-field.ts": `import "./color-field.css"

export default class extends HTMLElement {
  input = Object.assign(document.createElement("input"), { type: "color", className: "acme-color" })
  get value() { return this.input.value }
  set value(color) { if (color) this.input.value = color }
  connectedCallback() { this.append(this.input) }
}
`,
  "cms/stock-page.ts": `export default class extends HTMLElement {
  connectedCallback() { this.textContent = "Stock of " + (this as any).admin.base }
}
`,
}

const COLOR = 'document.querySelector(".acme-color")'

browserDescribe("the extensions of the CMS admin", () => {
  beforeAll(adminBuilt, SERVER_TIMEOUT)
  const target = serveCms("cms-extensions", { trusted: true, cms: { extensions: ["./cms/shop.ts"] }, files: FILES })

  adminTest(
    "a field type renders with its styles and saves its value, and a page opens from the navigation, under a strict policy",
    target,
    "ada",
    async (page) => {
      await openEntry(page, "tinted", [["p", {}, "Text"]])
      await shows(page, `${COLOR} !== null && getComputedStyle(${COLOR}).width`, "123px")
      await page.evaluate(`(() => {
        ${COLOR}.value = "#336699"
        ${COLOR}.dispatchEvent(new Event("input", { bubbles: true }))
      })()`)
      await saved(page)
      expect(
        await page.evaluate(
          'fetch("/admin/api/c/posts/tinted").then((answer) => answer.json()).then(({ entry }) => entry.data.tint)',
        ),
      ).toBe("#336699")
      await open(page, "/admin/c/posts/tinted", ".acme-color")
      expect(await page.evaluate(`${COLOR}.value`)).toBe("#336699")

      await click(page, '[...document.querySelectorAll("nav a")].find((one) => one.textContent === "Stock")')
      await shows(page, 'document.querySelector(".cms-page")?.textContent', "StockStock of /admin")
      expect(await page.evaluate("location.pathname")).toBe("/admin/acme-stock")
    },
  )
})
