import { expect, test } from "bun:test"
import { JSDOM, VirtualConsole } from "jsdom"
import type { CmsExtension, CmsFieldElement, CmsPageElement } from "../src/client/index.ts"
import type { AdminExtension } from "../src/server/admin/types.ts"
import { mountAdmin } from "./app.ts"
import { createExtensions, type Extensions } from "./extensions.ts"
import { entryForm, fieldControl, type FormContext } from "./form.ts"
import { takesProps } from "./schema.ts"

const { window } = new JSDOM('<!doctype html><body><div id="admin"></div></body>', {
  url: "https://a.test/admin",
  virtualConsole: new VirtualConsole(),
})
const doc = window.document as unknown as Document
const Base = window.HTMLElement as unknown as typeof HTMLElement
const settle = () => new Promise((resolve) => setTimeout(resolve, 5))
const one = <T extends Element>(selector: string) => doc.body.querySelector(selector) as T

class ColorField extends Base implements CmsFieldElement<string> {
  input = doc.createElement("input")
  field?: CmsFieldElement["field"]
  get value(): string | undefined {
    return this.input.value || undefined
  }
  set value(color: string | undefined) {
    this.input.value = color ?? ""
  }
  connectedCallback() {
    this.append(this.input)
  }
}
const loads =
  <E extends HTMLElement>(Element: new () => E) =>
  async () => ({ default: Element })
const color = { type: "string", title: "Tint", "x-hamur-cms": "color" }

/** The host over one extension, `acme-shop`, and how often its script was loaded. */
function hostOf(extension: Omit<CmsExtension, "name">, script?: () => Promise<{ extensions: CmsExtension[] }>) {
  const { fields = {}, pages = [], panels = [] } = extension
  const listed: AdminExtension = {
    name: "acme-shop",
    fields: Object.entries(fields).map(([name, { label }]) => ({ name, label, schema: { type: "string" } })),
    pages: pages.map(({ path, title }) => ({ path, title, can: "Cms::read" })),
    panels: panels.map(({ title }) => ({ title, can: "Cms::settings" })),
  }
  const loaded: string[] = []
  const host = createExtensions(
    doc,
    { base: "/admin", timeZone: "Europe/Istanbul", extensions: { script: "/x.js", list: [listed] } },
    async (url) => {
      loaded.push(url)
      return script ? script() : { extensions: [{ name: "acme-shop", ...extension }] }
    },
  )
  return { host, loaded }
}
const contextOf = (extensions?: Extensions): FormContext => ({ doc, references: async () => [], extensions })
const show = (element: HTMLElement) => one("#admin").replaceChildren(element)

test("a field type renders the fields that name it and its value is the one the form gives", async () => {
  const { host, loaded } = hostOf({ fields: { color: { label: "Color", element: loads(ColorField) } } })
  expect(loaded).toEqual([])
  const schema = { type: "object", properties: { tint: color, other: color }, required: ["tint"] }
  const form = entryForm(contextOf(host), schema, { tint: "#112233" })
  show(form.element)
  expect(form.value()).toEqual({ tint: "#112233" })
  await settle()
  expect(loaded).toEqual(["/x.js"])
  const group = one<HTMLElement>('[role="group"][aria-label="Tint"]')
  const element = group.firstElementChild as ColorField
  expect(element.field).toEqual({ label: "Tint", required: true, schema: color })
  expect(element.input.value).toBe("#112233")
  element.input.value = "#445566"
  element.input.dispatchEvent(new window.Event("input", { bubbles: true }) as unknown as Event)
  expect(form.value()).toEqual({ tint: "#445566" })
  element.input.value = ""
  element.input.dispatchEvent(new window.Event("change", { bubbles: true }) as unknown as Event)
  expect(form.value()).toEqual({})
})

class ThrowsAtOnce extends Base {
  constructor() {
    super()
    throw new Error("no constructor")
  }
}
class ThrowsConnected extends Base {
  connectedCallback() {
    throw new Error("no connection")
  }
}
class ThrowsOnSet extends Base {
  set value(_: unknown) {
    throw new Error("no value")
  }
}

test.each([
  ["no constructor", loads(ThrowsAtOnce)],
  ["no connection", loads(ThrowsConnected)],
  ["no value", loads(ThrowsOnSet)],
  ["no file", () => Promise.reject(new Error("no file"))],
  ["its module does not default-export the class of an element", loads(undefined as never)],
])("a field that fails with %s names its extension, shows its value and keeps it", async (reason, element) => {
  const { host } = hostOf({ fields: { color: { label: "Color", element } } })
  const field = fieldControl(contextOf(host), color, "#112233", "tint")
  show(field.element)
  await settle()
  expect(one(".cms-error").textContent).toBe(`The field type "color" of the extension "acme-shop" failed: ${reason}`)
  expect(one("pre").textContent).toBe('"#112233"')
  expect(field.value()).toBe("#112233")
})

test("a field that throws while it is edited keeps the last value it gave", async () => {
  class Breaks extends ColorField {
    override get value() {
      if (this.input.value === "bad") throw new Error("not a color")
      return this.input.value
    }
    override set value(color: string | undefined) {
      this.input.value = color ?? ""
    }
  }
  const { host } = hostOf({ fields: { color: { label: "Color", element: loads(Breaks) } } })
  const field = fieldControl(contextOf(host), color, "#112233", "tint")
  show(field.element)
  await settle()
  for (const text of ["#445566", "bad"]) {
    const input = one<HTMLInputElement>("input")
    input.value = text
    input.dispatchEvent(new window.Event("input", { bubbles: true }) as unknown as Event)
  }
  expect(one(".cms-error").textContent).toContain('"acme-shop" failed: not a color')
  expect(field.value()).toBe("#445566")
})

test("a script that does not load fails each field with the reason", async () => {
  const { host } = hostOf({ fields: { color: { label: "Color", element: loads(ColorField) } } }, () =>
    Promise.reject(new Error("offline")),
  )
  const field = fieldControl(contextOf(host), color, "#112233", "tint")
  show(field.element)
  await settle()
  expect(one(".cms-error").textContent).toContain('"acme-shop" failed: offline')
  expect(field.value()).toBe("#112233")
})

test("a field whose extension was removed shows its value as JSON with the name of its type, and keeps it", () => {
  const field = fieldControl(contextOf(), color, "#112233", "tint")
  show(field.element)
  expect(one("pre").textContent).toBe('"#112233"')
  expect(one(".cms-hint").textContent).toBe(
    'No extension of this site has the field type "color"; the value is kept as it is',
  )
  expect(field.value()).toBe("#112233")
})

test("a block that requires a prop of an installed field type can be inserted", () => {
  const { host } = hostOf({ fields: { color: { label: "Color", element: loads(ColorField) } } })
  const schema = { type: "object", properties: { tint: color }, required: ["tint"] }
  expect(takesProps(schema)).toBe(false)
  expect(takesProps(schema, host.fields)).toBe(true)
})

class StockPage extends Base implements CmsPageElement {
  admin?: CmsPageElement["admin"]
  connectedCallback() {
    this.textContent = `stock at ${this.admin!.base} in ${this.admin!.timeZone}`
  }
}

test("a page and a panel get the admin's context; one that throws names its extension beside the others", async () => {
  const { host } = hostOf({
    pages: [{ path: "stock", title: "Stock", element: loads(StockPage) }],
    panels: [
      { title: "Broken", element: loads(ThrowsConnected) },
      { title: "Shop", element: loads(StockPage) },
    ],
  })
  expect(host.page("none", () => {})).toBeUndefined()
  show(host.page("stock", () => {})!)
  await settle()
  expect(one(".cms-page h1").textContent).toBe("Stock")
  expect(one(".cms-page").textContent).toContain("stock at /admin in Europe/Istanbul")
  one("#admin").replaceChildren(...host.panels(() => {}))
  await settle()
  const [broken, shop] = [...doc.body.querySelectorAll("section")]
  expect(broken!.textContent).toBe('BrokenThe panel "Broken" of the extension "acme-shop" failed: no connection')
  expect(shop!.textContent).toBe("Shopstock at /admin in Europe/Istanbul")
})

test("the navigation links the pages of the extensions and opens them without a reload", async () => {
  const { host } = hostOf({ pages: [{ path: "stock", title: "Stock", element: loads(StockPage) }] })
  mountAdmin(
    doc,
    { base: "/admin", user: "ada", can: [], collections: [], blocks: [] },
    async () => Response.json({ items: [] }),
    host,
  )
  const link = [...doc.body.querySelectorAll("a")].find(({ textContent }) => textContent === "Stock")!
  expect(link.getAttribute("href")).toBe("/admin/stock")
  link.click()
  await settle()
  expect(window.location.pathname).toBe("/admin/stock")
  expect(one("main").textContent).toContain("stock at /admin")
})
