import type { AdminRow, Dashboard } from "../src/server/admin/entries.ts"
import { segment, type AdminApi } from "./api.ts"
import { shownZone } from "./dates.ts"
import { el } from "./dom.ts"
import { datesText } from "./list.ts"

export interface DashboardContext {
  doc: Document
  api: AdminApi
  base: string
  /** The site's time zone; UTC without one. */
  timeZone?: string | undefined
  open(path: string): void
}

/** The entries edited last, those scheduled, those waiting for review, and the search indexes that could not be stored. */
export function dashboardPage(ctx: DashboardContext): { element: HTMLElement; loaded: Promise<void> } {
  const { doc } = ctx
  const zone = shownZone(ctx.timeZone)
  const element = el(doc, "section", { class: "cms-page" }, [el(doc, "h1", {}, ["Dashboard"])])
  const rows = (title: string, list: AdminRow[], empty: string) =>
    el(doc, "section", {}, [
      el(doc, "h2", {}, [title]),
      list.length
        ? el(
            doc,
            "ul",
            {},
            list.map((row) => {
              const target = `/c/${segment(row.collection)}/${segment(row.id)}`
              const link = el(doc, "a", { href: `${ctx.base}${target}` }, [row.title])
              link.addEventListener("click", (event) => {
                event.preventDefault()
                ctx.open(target)
              })
              const isScheduled = row.status === "scheduled"
              const when = isScheduled ? row.publishedAt : row.updatedAt
              const dates = datesText(row, zone)
              return el(doc, "li", {}, [
                link,
                ` · ${row.collection} · ${row.status}`,
                ...(isScheduled || dates === "" ? [] : [` · ${dates}`]),
                ...(when
                  ? [
                      " · ",
                      el(doc, "time", { datetime: when }, [isScheduled ? dates : new Date(when).toLocaleString()]),
                    ]
                  : []),
              ])
            }),
          )
        : el(doc, "p", {}, [empty]),
    ])
  const loaded = ctx.api.get<Dashboard>("dashboard").then((answer) => {
    if (!answer.ok) {
      element.append(el(doc, "p", { class: "cms-notice", role: "status" }, [answer.message]))
      return
    }
    const { recent, scheduled, review, searchIndex } = answer.data
    element.append(
      rows("Recent", recent, "Nothing edited yet."),
      rows("Scheduled", scheduled, "Nothing scheduled."),
      rows("Waiting for review", review, "Nothing waits for review."),
      el(doc, "section", {}, [
        el(doc, "h2", {}, ["Search index"]),
        searchIndex.length
          ? el(
              doc,
              "ul",
              {},
              searchIndex.map((problem) => el(doc, "li", {}, [`${problem.collection}: ${problem.message}`])),
            )
          : el(doc, "p", {}, ["No problems."]),
      ]),
    )
  })
  return { element, loaded }
}
