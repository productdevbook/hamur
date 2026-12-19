import type { ListedExports } from "../src/server/export.ts"
import type { AdminApi } from "./api.ts"
import { button, el } from "./dom.ts"

/** The archives of the site, each a link, and the button that asks for a new one. */
export function exportsSection({ doc, api }: { doc: Document; api: AdminApi }): {
  element: HTMLElement
  loaded: Promise<void>
} {
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const list = el(doc, "ul", { class: "cms-exports" })

  let asks = 0
  async function load(): Promise<void> {
    const ask = ++asks
    const answer = await api.get<ListedExports>("exports")
    if (ask !== asks) return
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    const { items, pending, failed } = answer.data
    list.replaceChildren(
      ...items.map(({ createdAt, bytes, url }) =>
        el(doc, "li", {}, [
          el(doc, "a", { href: url, download: "" }, [`${createdAt.slice(0, 16).replace("T", " ")} UTC`]),
          ` ${(bytes / 1_000_000).toFixed(1)} MB`,
        ]),
      ),
    )
    make.native.disabled = pending !== undefined
    notice.textContent =
      pending !== undefined
        ? "An export is being made; refresh the list in a while"
        : failed === undefined
          ? ""
          : "The last export could not be made; the server's log says why"
  }

  const make = button(doc, "Make an export", () => {
    make.native.disabled = true
    void api.send<{ name: string }>("POST", "exports", {}).then(async (answer) => {
      await load()
      if (!answer.ok) notice.textContent = answer.message
    })
  })
  const element = el(doc, "section", {}, [
    el(doc, "h2", {}, ["Exports"]),
    el(doc, "p", {}, [
      "An archive of everything the site holds: its tables, its media and each entry as Markdown, without passwords, tokens and webhook secrets. A new one takes the place of the last, and a link works for 24 hours.",
    ]),
    list,
    make.element,
    button(doc, "Refresh", () => void load()).element,
    notice,
  ])
  return { element, loaded: load() }
}
