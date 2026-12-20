import type { AdminRedirect } from "../src/server/redirects.ts"
import type { CursorPage } from "hamur/server"
import type { DashboardContext } from "./dashboard.ts"
import { button, el } from "./dom.ts"

/** The redirects of the site, 50 at a time: add one, or delete one. */
export function redirectsPage({ doc, api }: DashboardContext): { element: HTMLElement; loaded: Promise<void> } {
  const input = (name: string, label: string) =>
    el(doc, "input", { name, type: "text", "aria-label": label, placeholder: label, required: "" }) as HTMLInputElement
  const from = input("from", "From path")
  const to = input("to", "To path")
  const status = el(
    doc,
    "select",
    { name: "status", "aria-label": "Status" },
    ["301", "302", "307", "308"].map((value) => el(doc, "option", { value }, [value])),
  ) as HTMLSelectElement
  const form = el(doc, "form", { class: "cms-filters" }, [
    el(doc, "hamur-input", {}, [from]),
    el(doc, "hamur-input", {}, [to]),
    status,
    el(doc, "button", { type: "submit" }, ["Add redirect"]),
  ])
  const body = el(doc, "tbody")
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  let cursor: string | null = null
  const more = button(doc, "Load more", () => {
    if (more.native.getAttribute("aria-disabled") !== "true") void load(cursor)
  })
  more.element.hidden = true

  /** Why the row does not answer now, `""` for one that does. */
  const inactive = (row: AdminRedirect): string =>
    row.heldBy !== null
      ? `inactive while ${row.heldBy} is live at this path`
      : row.to === null
        ? `inactive: ${row.entry ?? "its entry"} is not live`
        : ""

  const lineOf = (row: AdminRedirect): HTMLElement => {
    const line = el(doc, "tr", {}, [
      ...[row.from, row.to ?? "", String(row.status), row.source, inactive(row)].map((text) =>
        el(doc, "td", {}, [text]),
      ),
      el(doc, "td", {}, [
        button(
          doc,
          "Delete",
          async () => {
            const answer = await api.send("DELETE", "redirects", { from: row.from })
            notice.textContent = answer.ok ? "Deleted" : answer.message
            if (answer.ok) line.remove()
          },
          { "aria-label": `Delete the redirect from ${row.from}` },
        ).element,
      ]),
    ])
    return line
  }

  let loads = 0
  async function load(after: string | null): Promise<void> {
    const own = ++loads
    // A disabled button would lose the focus.
    more.native.setAttribute("aria-disabled", "true")
    const query = after === null ? undefined : new URLSearchParams({ cursor: after })
    const answer = await api.get<CursorPage<AdminRedirect>>("redirects", query)
    if (own !== loads) return
    more.native.removeAttribute("aria-disabled")
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    const lines = answer.data.items.map(lineOf)
    if (after === null) body.replaceChildren(...lines)
    else body.append(...lines)
    cursor = answer.data.nextCursor
    more.element.hidden = cursor === null
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault()
    const answer = await api.send("POST", "redirects", {
      from: from.value,
      to: to.value,
      status: Number(status.value),
    })
    notice.textContent = answer.ok ? "Saved" : answer.message
    if (!answer.ok) return
    from.value = ""
    to.value = ""
    await load(null)
  })

  const element = el(doc, "section", { class: "cms-page" }, [
    el(doc, "h1", {}, ["Redirects"]),
    form,
    notice,
    el(doc, "table", { class: "cms-list" }, [
      el(doc, "thead", {}, [
        el(
          doc,
          "tr",
          {},
          ["From", "To", "Status", "Source", "Note", ""].map((name) => el(doc, "th", { scope: "col" }, [name])),
        ),
      ]),
      body,
    ]),
    more.element,
  ])
  return { element, loaded: load(null) }
}
