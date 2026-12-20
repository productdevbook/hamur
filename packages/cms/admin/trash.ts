import type { CursorPage } from "hamur/server"
import { collectionLabel } from "../src/label.ts"
import type { TrashedRow } from "../src/server/admin/entries.ts"
import type { AdminCollection } from "../src/server/admin/types.ts"
import { zonedText } from "../src/time-zone.ts"
import { segment, type Answer } from "./api.ts"
import type { DashboardContext } from "./dashboard.ts"
import { shownZone } from "./dates.ts"
import { button, el } from "./dom.ts"

/** The entries in the trash of every collection, 50 at a time: put one back, or delete it for good. */
export function trashPage({
  doc,
  api,
  base,
  open,
  collections,
  timeZone,
}: DashboardContext & { collections: readonly AdminCollection[] }): { element: HTMLElement; loaded: Promise<void> } {
  const zone = shownZone(timeZone)
  const body = el(doc, "tbody")
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  let cursor: string | null = null
  const more = button(doc, "Load more", () => void load(cursor))
  more.element.hidden = true

  const lineOf = (row: TrashedRow): HTMLElement => {
    const path = `c/${segment(row.collection)}/${segment(row.id)}`
    const link = el(doc, "a", { href: `${base}/${path}` }, [row.title])
    link.addEventListener("click", (event) => {
      event.preventDefault()
      open(`/${path}`)
    })
    const collection = collections.find(({ name }) => name === row.collection)
    const run = async (write: Promise<Answer<{ status?: string }>>, done: (status?: string) => string) => {
      const answer = await write
      if (answer.ok) line.remove()
      notice.textContent = answer.ok ? done(answer.data.status) : answer.message
    }
    const { version, title } = row
    const restore = () =>
      void run(
        api.send("POST", `${path}/restore`, { version }),
        (status) => `${title} is back, ${status ?? row.status}`,
      )
    const remove = () => {
      if (doc.defaultView!.confirm(`Delete ${title} for good? It cannot be brought back.`))
        void run(api.send("POST", `${path}/delete`, { version }), () => `${title} is deleted`)
    }
    const line = el(doc, "tr", { "data-id": `${row.collection}/${row.id}` }, [
      el(doc, "td", {}, [link]),
      el(doc, "td", {}, [collection ? collectionLabel(collection) : row.collection]),
      el(doc, "td", {}, [row.status]),
      el(doc, "td", {}, [el(doc, "time", { datetime: row.trashedAt }, [zonedText(row.trashedAt, zone)])]),
      el(doc, "td", {}, [
        ...(row.may.restore ? [button(doc, "Restore", restore, { "aria-label": `Restore ${title}` }).element] : []),
        ...(row.may.delete
          ? [button(doc, "Delete for good", remove, { "aria-label": `Delete ${title} for good` }).element]
          : []),
      ]),
    ])
    return line
  }

  let loads = 0
  async function load(after: string | null): Promise<void> {
    const own = ++loads
    const answer = await api.get<CursorPage<TrashedRow>>(
      "trash",
      after === null ? undefined : new URLSearchParams({ cursor: after }),
    )
    if (own !== loads) return
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    body.append(...answer.data.items.map(lineOf))
    cursor = answer.data.nextCursor
    more.element.hidden = cursor === null
    if (!body.childElementCount) notice.textContent = "The trash is empty."
  }

  const element = el(doc, "section", { class: "cms-page" }, [
    el(doc, "h1", {}, ["Trash"]),
    notice,
    el(doc, "table", { class: "cms-list" }, [
      el(doc, "thead", {}, [
        el(
          doc,
          "tr",
          {},
          ["Title", "Collection", "Status", "In the trash since", ""].map((name) =>
            el(doc, "th", { scope: "col" }, [name]),
          ),
        ),
      ]),
      body,
    ]),
    more.element,
  ])
  return { element, loaded: load(null) }
}
