import type { CursorPage } from "hamur/server"
import type { AdminEntry } from "../src/server/admin/entries.ts"
import type { AdminRevision } from "../src/server/admin/history.ts"
import { zonedText } from "../src/time-zone.ts"
import { actionText } from "./actions.ts"
import { segment } from "./api.ts"
import type { DashboardContext } from "./dashboard.ts"
import { shownZone } from "./dates.ts"
import { differencesBetween } from "./differences.ts"
import { button, el } from "./dom.ts"

/** Who saved a version, and the others whose changes it stores: `Ada, with Bob`. */
const writersText = (author: AdminRevision["author"], others: NonNullable<AdminRevision["with"]>): string => {
  const [by, ...more] = [author, ...others].map((one) => one?.name ?? one?.id ?? "")
  return more.length ? `${by}, with ${more.join(", ")}` : by!
}

/** The versions of an entry, 50 at a time: what changed between two of them, and a restore of one as a new version. */
export function revisionsPage({
  doc,
  api,
  base,
  open,
  collection,
  id,
  timeZone,
}: DashboardContext & { collection: string; id: string }): { element: HTMLElement; loaded: Promise<void> } {
  const zone = shownZone(timeZone)
  const path = `c/${segment(collection)}/${segment(id)}`
  const back = el(doc, "a", { href: `${base}/${path}` }, ["Back to the entry"])
  back.addEventListener("click", (event) => {
    event.preventDefault()
    open(`/${path}`)
  })
  const select = (label: string) => el(doc, "select", { "aria-label": label }) as HTMLSelectElement
  const [from, to] = [select("From version"), select("To version")]
  const compare = el(doc, "form", { class: "cms-filters" }, [
    "From",
    from,
    "to",
    to,
    el(doc, "button", { type: "submit" }, ["Compare"]),
  ])
  const shown = el(doc, "div")
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const body = el(doc, "tbody")
  let now = 0
  let cursor: string | null = null
  const more = button(doc, "Load more", () => void load(cursor))
  more.element.hidden = compare.hidden = true

  const restore = async (version: number) => {
    if (!doc.defaultView!.confirm(`Save version ${version} of ${id} as a new version?`)) return
    const answer = await api.send<{ version: number }>("POST", `${path}/revisions`, { version: now, revision: version })
    if (answer.ok) await load(null)
    notice.replaceChildren(
      answer.ok
        ? `Version ${version} is saved as version ${answer.data.version}`
        : answer.message === "Forbidden"
          ? "You are not allowed to save this entry"
          : answer.message,
    )
    if (!answer.ok && answer.status === 409)
      notice.append(" ", button(doc, "Reload", () => open(`/${path}/revisions`)).element)
  }

  const lineOf = ({ version, action, status, author, with: others = [], at, ...detail }: AdminRevision): HTMLElement =>
    el(doc, "tr", { "data-version": String(version) }, [
      el(doc, "td", {}, [String(version)]),
      el(doc, "td", {}, [action === null ? "" : actionText(action, detail)]),
      el(doc, "td", {}, [status]),
      el(doc, "td", {}, [writersText(author, others)]),
      el(doc, "td", {}, [el(doc, "time", { datetime: at }, [zonedText(at, zone)])]),
      el(
        doc,
        "td",
        {},
        version === now
          ? ["current"]
          : [
              button(doc, "Restore", () => void restore(version), { "aria-label": `Restore version ${version}` })
                .element,
            ],
      ),
    ])

  let loads = 0
  async function load(after: string | null): Promise<void> {
    const own = ++loads
    if (after === null) more.element.hidden = true
    const [entry, list] = await Promise.all([
      after === null ? api.get<AdminEntry>(path) : undefined,
      api.get<CursorPage<AdminRevision>>(
        `${path}/revisions`,
        after === null ? undefined : new URLSearchParams({ cursor: after }),
      ),
    ])
    if (own !== loads) return
    const refused = [entry, list].find((answer) => answer?.ok === false)
    if (refused?.ok === false) {
      notice.textContent = refused.message
      more.element.hidden = cursor === null
      return
    }
    if (entry?.ok) now = entry.data.version
    if (!list.ok) return
    const { items, nextCursor } = list.data
    const options = () => items.map(({ version }) => el(doc, "option", { value: String(version) }, [String(version)]))
    if (after === null) {
      body.replaceChildren()
      from.replaceChildren()
      to.replaceChildren()
    }
    body.append(...items.map(lineOf))
    from.append(...options())
    to.append(...options())
    if (after === null && items[1]) from.value = String(items[1].version)
    compare.hidden = from.options.length < 2
    cursor = nextCursor
    more.element.hidden = cursor === null
    notice.textContent = body.childElementCount ? "" : "This entry has no revisions."
  }

  compare.addEventListener("submit", async (event) => {
    event.preventDefault()
    shown.replaceChildren(await differencesBetween(doc, api, { collection, id }, from.value, to.value))
  })

  const element = el(doc, "section", { class: "cms-page" }, [
    el(doc, "h1", {}, [`Revisions of ${id}`]),
    back,
    notice,
    compare,
    shown,
    el(doc, "table", { class: "cms-list" }, [
      el(doc, "thead", {}, [
        el(
          doc,
          "tr",
          {},
          ["Version", "Change", "Status", "By", "When", ""].map((name) => el(doc, "th", { scope: "col" }, [name])),
        ),
      ]),
      body,
    ]),
    more.element,
  ])
  return { element, loaded: load(null) }
}
