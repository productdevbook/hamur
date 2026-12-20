import type { CursorPage } from "hamur/server"
import { collectionLabel } from "../src/label.ts"
import type { AdminCollection } from "../src/server/admin/types.ts"
import type { AdminRow } from "../src/server/admin/entries.ts"
import { zonedText } from "../src/time-zone.ts"
import { segment, type AdminApi } from "./api.ts"
import { shownZone } from "./dates.ts"
import { button, checkedOf, el } from "./dom.ts"

/** What a list page reads. */
export interface ListContext {
  doc: Document
  api: AdminApi
  /** The URL path of the admin. */
  base: string
  collection: AdminCollection
  /** The site's time zone; UTC without one. */
  timeZone?: string | undefined
  /** Opens a page of the admin, by its path below `base`. */
  open(path: string): void
}

/** A change made to every selected entry, one write each. */
export type BulkAction = "publish" | "unpublish" | "trash"

export interface ListPage {
  element: HTMLElement
  /** Settles when the first page is shown. */
  loaded: Promise<void>
  /** Runs `action` on each selected entry in turn; an entry it fails for keeps its row and shows why. */
  bulk(action: BulkAction): Promise<void>
}

type Written = { version: number; status?: AdminRow["status"] }

interface Line {
  row: AdminRow
  selected: boolean
  element: HTMLTableRowElement
  box: HTMLElement
  message: HTMLElement
}

const STATUS_OPTIONS = ["", "draft", "scheduled", "published", "archived", "trash"]

const DONE: Record<BulkAction, string> = { publish: "Published", unpublish: "Unpublished", trash: "Moved to the trash" }

/** Where an entry of a collection of files and rows comes from, with the note on an edit whose file changed. */
export const stateText = (state: AdminRow["state"]): string | undefined =>
  state && "note" in state && state.note !== undefined ? `${state.state} (${state.note})` : state?.state

const REVIEW = { requested: "waits for review", changes: "sent back" } as const

/** What the status alone does not say: when a scheduled entry comes, when one goes, and where the review of a draft is. */
export function datesText(
  row: Pick<AdminRow, "status" | "publishedAt" | "unpublishAt" | "review">,
  zone: string,
): string {
  if (row.status === "draft") return row.review ? REVIEW[row.review] : ""
  const at = row.status === "scheduled" && row.publishedAt ? [`at ${zonedText(row.publishedAt, zone)}`] : []
  const isVisible = row.status === "scheduled" || row.status === "published"
  const until = isVisible && row.unpublishAt ? [`until ${zonedText(row.unpublishAt, zone)}`] : []
  return [...at, ...until].join(", ")
}

/** The entries of a collection, 50 a page: filters by status, author, locale and title, two sorts, and the same change to many. */
export function listPage(ctx: ListContext): ListPage {
  const { doc, api, collection } = ctx
  const zone = shownZone(ctx.timeZone)
  const path = `c/${segment(collection.name)}`
  const control = (tag: string, name: string, label: string, attributes: Record<string, string> = {}) => {
    const input = el(doc, tag, { name, "aria-label": label, ...attributes }) as HTMLInputElement | HTMLSelectElement
    return input
  }
  const status = control("select", "status", "Status") as HTMLSelectElement
  for (const value of STATUS_OPTIONS) status.append(el(doc, "option", { value }, [value === "" ? "Any status" : value]))
  const author = control("input", "author", "Author", { type: "text", placeholder: "Author" })
  const locale = control("input", "locale", "Locale", { type: "text", placeholder: "Locale" })
  const text = control("input", "text", "Title", { type: "search", placeholder: "Title" })
  const sort = control("select", "sort", "Sort") as HTMLSelectElement
  sort.append(
    el(doc, "option", { value: "updated" }, ["Updated"]),
    el(doc, "option", { value: "published" }, ["Published"]),
  )
  const filters = el(doc, "form", { class: "cms-filters", role: "search" }, [
    status,
    el(doc, "hamur-input", {}, [author]),
    el(doc, "hamur-input", {}, [locale]),
    el(doc, "hamur-input", {}, [text]),
    sort,
    el(doc, "button", { type: "submit" }, ["Filter"]),
  ])
  const body = el(doc, "tbody")
  const all = el(doc, "hamur-checkbox", { "aria-label": "Select all" }, [el(doc, "hamur-checkbox-indicator")])
  const table = el(doc, "table", { class: "cms-list" }, [
    el(doc, "thead", {}, [
      el(doc, "tr", {}, [
        el(doc, "th", {}, [all]),
        ...["Title", "Status", "Locale", "Updated", ""].map((name) => el(doc, "th", { scope: "col" }, [name])),
      ]),
    ]),
    body,
  ])
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const more = button(doc, "Load more", () => {
    if (more.native.getAttribute("aria-disabled") !== "true") void load(cursor)
  })
  more.element.hidden = true
  let lines: Line[] = []
  let cursor: string | null = null

  const setChecked = (box: HTMLElement, value: boolean) => {
    ;(box as HTMLElement & { checked?: boolean }).checked = value
    box.toggleAttribute("data-checked", value)
  }

  const lineOf = (row: AdminRow): Line => {
    const box = el(doc, "hamur-checkbox", { "aria-label": `Select ${row.title}` }, [
      el(doc, "hamur-checkbox-indicator"),
    ])
    const message = el(doc, "td", { class: "cms-row-message" })
    const when = el(doc, "small", { class: "cms-when" }, [datesText(row, zone)])
    const statusCell = el(doc, "td", {}, [el(doc, "span", { class: "cms-status" }, [row.status]), " ", when])
    const marks = [...(row.outdated ? ["out of date"] : []), ...[stateText(row.state) ?? []].flat()]
    const link = el(doc, "a", { href: `${ctx.base}/${path}/${segment(row.id)}` }, [row.title])
    link.addEventListener("click", (event) => {
      event.preventDefault()
      ctx.open(`/${path}/${segment(row.id)}`)
    })
    const element = el(doc, "tr", { "data-id": row.id }, [
      el(doc, "td", {}, [box]),
      el(
        doc,
        "td",
        {},
        marks.length ? [link, " ", el(doc, "small", { class: "cms-origin" }, [marks.join(" · ")])] : [link],
      ),
      statusCell,
      el(doc, "td", {}, [row.locale]),
      el(
        doc,
        "td",
        {},
        row.updatedAt === null ? [] : [el(doc, "time", { datetime: row.updatedAt }, [zonedText(row.updatedAt, zone)])],
      ),
      message,
    ]) as HTMLTableRowElement
    const line: Line = { row, selected: false, element, box, message }
    box.addEventListener("checkedchange", (event) => void (line.selected = checkedOf(event)))
    return line
  }

  all.addEventListener("checkedchange", (event) => {
    const value = checkedOf(event)
    for (const line of lines) {
      line.selected = value
      setChecked(line.box, value)
    }
  })

  const query = () => {
    const params = new URLSearchParams()
    for (const input of [status, author, locale, text, sort])
      if (input.value !== "") params.set(input.name, input.value)
    return params
  }

  let loads = 0
  async function load(after: string | null): Promise<void> {
    const own = ++loads
    // A disabled button would lose the focus.
    more.native.setAttribute("aria-disabled", "true")
    const params = query()
    if (after !== null) params.set("cursor", after)
    const answer = await api.get<CursorPage<AdminRow>>(path, params)
    if (own !== loads) return
    more.native.removeAttribute("aria-disabled")
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    const added = answer.data.items.map(lineOf)
    lines = after === null ? added : [...lines, ...added]
    if (after === null) body.replaceChildren(...added.map((line) => line.element))
    else body.append(...added.map((line) => line.element))
    cursor = answer.data.nextCursor
    more.element.hidden = cursor === null
    notice.textContent = lines.length ? "" : "No entries match."
  }

  filters.addEventListener("submit", (event) => {
    event.preventDefault()
    void load(null)
  })

  async function bulk(action: BulkAction): Promise<void> {
    for (const line of lines.filter((one) => one.selected)) {
      const target = `${path}/${segment(line.row.id)}`
      const answer =
        action === "trash"
          ? await api.send<Written>("DELETE", target, { version: line.row.version })
          : await api.send<Written>("POST", `${target}/${action}`, { version: line.row.version })
      if (!answer.ok) {
        line.message.textContent = answer.message
        line.element.dataset.failed = ""
        continue
      }
      delete line.element.dataset.failed
      line.row = {
        ...line.row,
        version: answer.data.version,
        status: answer.data.status ?? line.row.status,
        trashed: action === "trash",
        ...(action === "trash" ? {} : { unpublishAt: null, review: null }),
      }
      line.element.querySelector(".cms-status")!.textContent = line.row.status
      line.element.querySelector(".cms-when")!.textContent = datesText(line.row, zone)
      line.message.textContent = DONE[action]
      line.selected = false
      setChecked(line.box, false)
    }
  }

  const create = button(doc, "New entry", () => ctx.open(`/new/${segment(collection.name)}`))
  const actions = el(doc, "div", { class: "cms-actions", role: "toolbar", "aria-label": "Selected entries" }, [
    button(doc, "Publish", () => void bulk("publish")).element,
    button(doc, "Unpublish", () => void bulk("unpublish")).element,
    button(doc, "Move to trash", () => void bulk("trash")).element,
  ])
  const element = el(doc, "section", { class: "cms-page" }, [
    el(doc, "header", {}, [el(doc, "h1", {}, [collectionLabel(collection)]), create.element]),
    filters,
    actions,
    table,
    notice,
    more.element,
  ])
  return { element, loaded: load(null), bulk }
}
