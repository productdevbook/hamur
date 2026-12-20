import type { AdminMenu, AdminMenuItem } from "../src/server/menus.ts"
import type { CmsMenuItem } from "../src/types.ts"
import { segment } from "./api.ts"
import type { DashboardContext } from "./dashboard.ts"
import { button, el } from "./dom.ts"

/** The items of one level and their children, each with its label and either an entry or a URL; a hidden one can be moved and removed. */
function itemsEditor(
  doc: Document,
  items: readonly AdminMenuItem[],
): { element: HTMLElement; value(): AdminMenuItem[] } {
  type Line = { element: HTMLElement; remove: HTMLButtonElement; value(): AdminMenuItem }
  const lines: Line[] = []
  const list = el(doc, "ol", { class: "cms-menu" })
  const draw = () => list.replaceChildren(...lines.map((line) => line.element))
  const add = (item: AdminMenuItem): void => {
    const field = (label: string, value: string | undefined, placeholder: string) =>
      el(doc, "input", { type: "text", "aria-label": label, placeholder, value }) as HTMLInputElement
    const { hidden } = item
    const shown: Pick<CmsMenuItem, "label" | "entry" | "url"> = item.hidden === undefined ? item : { label: "" }
    const label = field("Label", shown.label, "Label")
    const entry = field("Entry", shown.entry, "Entry, such as posts/a")
    const url = field("URL", shown.url, "or a URL")
    const children = itemsEditor(doc, item.children ?? [])
    const move = (by: number, pressed: HTMLButtonElement) => {
      const at = lines.indexOf(line)
      if (at + by < 0 || at + by >= lines.length) return
      lines.splice(at, 1)
      lines.splice(at + by, 0, line)
      draw()
      pressed.focus()
    }
    const up = button(doc, "Up", () => {
      move(-1, up.native)
    })
    const down = button(doc, "Down", () => {
      move(1, down.native)
    })
    const remove = button(doc, "Remove", () => {
      const at = lines.indexOf(line)
      lines.splice(at, 1)
      draw()
      ;(lines[Math.min(at, lines.length - 1)]?.remove ?? more.native).focus()
    })
    const line: Line = {
      element: el(doc, "li", {}, [
        el(doc, "div", { class: "cms-actions" }, [
          ...(hidden === undefined
            ? [label, entry, url].map((input) => el(doc, "hamur-input", {}, [input]))
            : ["An item for an entry you may not read"]),
          up.element,
          down.element,
          remove.element,
        ]),
        children.element,
      ]),
      remove: remove.native,
      value: () => {
        const below = children.value()
        if (hidden !== undefined) return { hidden, ...(below.length ? { children: below } : {}) }
        return {
          label: label.value,
          ...(entry.value === "" ? {} : { entry: entry.value }),
          ...(url.value === "" ? {} : { url: url.value }),
          ...(below.length ? { children: below } : {}),
        }
      },
    }
    lines.push(line)
    draw()
  }
  const more = button(doc, "Add item", () => add({ label: "" }))
  for (const item of items) add(item)
  const element = el(doc, "div", {}, [list, more.element])
  return { element, value: () => lines.map((line) => line.value()) }
}

/** The menus of the site, each with its items, and a form that adds one. */
export function menusPage({ doc, api }: DashboardContext): { element: HTMLElement; loaded: Promise<void> } {
  const list = el(doc, "div")
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const show = (menu: AdminMenu) => {
    let { version } = menu
    const target = `menus/${segment(menu.name)}`
    const items = itemsEditor(doc, menu.items)
    const message = el(doc, "p", { class: "cms-notice", role: "status" })
    const save = async () => {
      const answer = await api.send<{ version: number }>("PATCH", target, { version, items: items.value() })
      if (answer.ok) version = answer.data.version
      message.textContent = answer.ok ? "Saved" : answer.message
    }
    const remove = async () => {
      const answer = await api.send("DELETE", target, { version })
      if (answer.ok) element.remove()
      else message.textContent = answer.message
    }
    const element = el(doc, "section", { class: "cms-group", "data-menu": menu.name }, [
      el(doc, "h2", {}, [menu.name]),
      items.element,
      el(doc, "div", { class: "cms-actions" }, [
        button(doc, "Save", () => void save()).element,
        button(doc, "Delete menu", () => void remove()).element,
      ]),
      message,
    ])
    list.append(element)
  }
  const name = el(doc, "input", {
    name: "name",
    type: "text",
    "aria-label": "Menu name",
    placeholder: "Menu name",
    required: "",
  }) as HTMLInputElement
  const form = el(doc, "form", { class: "cms-filters" }, [
    el(doc, "hamur-input", {}, [name]),
    el(doc, "button", { type: "submit" }, ["New menu"]),
  ])
  form.addEventListener("submit", async (event) => {
    event.preventDefault()
    const answer = await api.send<{ name: string; version: number }>("POST", "menus", { name: name.value, items: [] })
    notice.textContent = answer.ok ? "" : answer.message
    if (!answer.ok) return
    name.value = ""
    show({ ...answer.data, items: [] })
  })
  const loaded = api.get<{ items: AdminMenu[] }>("menus").then((answer) => {
    if (answer.ok) answer.data.items.forEach(show)
    else notice.textContent = answer.message
  })
  return {
    element: el(doc, "section", { class: "cms-page" }, [el(doc, "h1", {}, ["Menus"]), form, notice, list]),
    loaded,
  }
}
