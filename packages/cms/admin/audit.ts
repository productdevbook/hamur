import type { CursorPage } from "hamur/server"
import type { AuditRow, AuditUser } from "../src/server/admin/audit.ts"
import { zonedText } from "../src/time-zone.ts"
import { ACTIONS, actionText } from "./actions.ts"
import { segment } from "./api.ts"
import type { DashboardContext } from "./dashboard.ts"
import { shownZone } from "./dates.ts"
import { button, el } from "./dom.ts"

const nameOf = ({ id, name, email }: AuditUser) => name ?? email ?? id

/** What a row keeps beside its action, as `name: main`, without what its other columns say. */
function detailText(detail: Record<string, unknown>, label = ""): string[] {
  return Object.entries(detail).flatMap(([key, value]) => {
    if (label === "" && ["revision", "edit", "user"].includes(key)) return []
    const own = label === "" ? key : `${label} ${key}`
    if (own === "with" && Array.isArray(value)) return [`with: ${value.join(", ")}`]
    if (typeof value === "object" && value !== null) return detailText(value as Record<string, unknown>, own)
    return value === null ? [] : [`${own}: ${String(value)}`]
  })
}

/** The audit log of the site, 50 rows at a time, the newest first, of one user, entry or action when a filter names it. */
export function auditPage({ doc, api, base, timeZone, open }: DashboardContext): {
  element: HTMLElement
  loaded: Promise<void>
} {
  const zone = shownZone(timeZone)
  const input = (name: string, label: string) =>
    el(doc, "input", { name, type: "text", "aria-label": label, placeholder: label }) as HTMLInputElement
  const user = input("user", "User id")
  const entry = input("entry", "Entry, such as posts/a")
  const action = el(doc, "select", { name: "action", "aria-label": "Action" }, [
    el(doc, "option", { value: "" }, ["Any action"]),
    ...Object.entries(ACTIONS).map(([value, label]) => el(doc, "option", { value }, [label])),
  ]) as HTMLSelectElement
  const filters = el(doc, "form", { class: "cms-filters", role: "search" }, [
    el(doc, "hamur-input", {}, [user]),
    el(doc, "hamur-input", {}, [entry]),
    action,
    el(doc, "button", { type: "submit" }, ["Filter"]),
  ])
  const body = el(doc, "tbody")
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  let cursor: string | null = null
  let params = new URLSearchParams()
  const more = button(doc, "Load more", () => void load(cursor))
  more.element.hidden = true

  const subject = (row: AuditRow): Node | string => {
    if (row.entry === null || row.entry === "another entry") return row.entry ?? row.collection ?? row.media ?? ""
    const at = row.entry.indexOf("/")
    const path = `/c/${segment(row.entry.slice(0, at))}/${segment(row.entry.slice(at + 1))}`
    const link = el(doc, "a", { href: `${base}${path}` }, [row.entry])
    link.addEventListener("click", (event) => {
      event.preventDefault()
      open(path)
    })
    return link
  }

  const lineOf = (row: AuditRow): HTMLElement =>
    el(doc, "tr", {}, [
      el(doc, "td", {}, [el(doc, "time", { datetime: row.at }, [zonedText(row.at, zone)])]),
      el(doc, "td", row.user ? { title: row.user.id } : {}, [row.user ? nameOf(row.user) : ""]),
      el(doc, "td", {}, [actionText(row.action, row.detail ?? {})]),
      el(doc, "td", {}, [subject(row)]),
      el(doc, "td", {}, [row.version === null ? "" : String(row.version)]),
      el(doc, "td", {}, [[...(row.member ? [nameOf(row.member)] : []), ...detailText(row.detail ?? {})].join(", ")]),
    ])

  let loads = 0
  async function load(after: string | null): Promise<void> {
    const own = ++loads
    const query = new URLSearchParams(params)
    if (after !== null) query.set("cursor", after)
    const answer = await api.get<CursorPage<AuditRow>>("audit", query)
    if (own !== loads) return
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    if (after === null) body.replaceChildren()
    body.append(...answer.data.items.map(lineOf))
    cursor = answer.data.nextCursor
    more.element.hidden = cursor === null
    notice.textContent = body.childElementCount ? "" : "No rows match."
  }

  filters.addEventListener("submit", (event) => {
    event.preventDefault()
    params = new URLSearchParams()
    for (const { name, value } of [user, entry, action]) if (value.trim() !== "") params.set(name, value.trim())
    void load(null)
  })

  const element = el(doc, "section", { class: "cms-page" }, [
    el(doc, "h1", {}, ["Audit log"]),
    filters,
    notice,
    el(doc, "table", { class: "cms-list" }, [
      el(doc, "thead", {}, [
        el(
          doc,
          "tr",
          {},
          ["When", "Who", "What", "Of", "Version", "Details"].map((name) => el(doc, "th", { scope: "col" }, [name])),
        ),
      ]),
      body,
    ]),
    more.element,
  ])
  return { element, loaded: load(null) }
}
