import type { SitesState } from "../src/server/admin/shell.ts"
import type { DeletedSite } from "../src/server/admin/exports.ts"
import type { AdminSite } from "../src/server/admin/sites.ts"
import { createApi, segment, type Fetcher } from "./api.ts"
import { button, el } from "./dom.ts"

/** The account menu: one link to the page of the user's sites on the base host, at `href`. */
export const allSitesLink = (doc: Document, href: string): HTMLElement => el(doc, "a", { href }, ["All sites"])

/**
 * The page of the user's sites on the base host. The button of a site opens its admin, signed in by a link made at the press, since one
 * works for a minute and once; the base site needs none.
 */
export function mountSites(
  doc: Document,
  { base }: SitesState,
  fetcher: Fetcher,
  go: (url: string) => void = (url) => doc.defaultView!.location.assign(url),
): void {
  const api = createApi(base, fetcher)
  const notice = el(doc, "p", { class: "cms-notice", role: "status" })
  const body = el(doc, "tbody")
  const gone = el(doc, "section", {})

  function openButton({ id, name }: AdminSite): HTMLElement {
    const open = async (): Promise<void> => {
      native.disabled = true
      const answer = await api.send<{ url: string }>("POST", `sites/${segment(id)}/handoff`, {})
      if (answer.ok) return go(answer.data.url)
      notice.textContent = answer.message
      native.disabled = false
    }
    const { element, native } = button(doc, "Open this site's admin", () => void open(), {
      "aria-label": `Open the admin of ${name}`,
    })
    return element
  }

  const lineOf = (site: AdminSite) =>
    el(doc, "tr", {}, [
      el(doc, "td", {}, [site.name]),
      el(doc, "td", {}, [site.host]),
      el(doc, "td", {}, [site.role]),
      el(doc, "td", {}, [
        site.id === "base" ? el(doc, "a", { href: base }, ["Open this site's admin"]) : openButton(site),
      ]),
    ])

  const deletedLine = ({ name, removesAt, exportURL }: DeletedSite) =>
    el(doc, "li", {}, [
      `${name}: removed after ${removesAt.slice(0, 10)}. `,
      exportURL === undefined
        ? "Its export is being made."
        : el(doc, "a", { href: exportURL, download: "" }, ["Download its export"]),
    ])

  async function load(): Promise<void> {
    const answer = await api.get<{ items: AdminSite[]; deleted?: DeletedSite[] }>("sites")
    if (!answer.ok) {
      notice.textContent = answer.message
      return
    }
    body.replaceChildren(...answer.data.items.map(lineOf))
    const { deleted = [] } = answer.data
    if (deleted.length)
      gone.replaceChildren(el(doc, "h2", {}, ["Deleted sites"]), el(doc, "ul", {}, deleted.map(deletedLine)))
    if (!answer.data.items.length) notice.textContent = "You are a member of no site yet"
  }

  doc.getElementById("admin")!.replaceChildren(
    el(doc, "main", {}, [
      el(doc, "section", { class: "cms-page" }, [
        el(doc, "h1", {}, ["Your sites"]),
        notice,
        el(doc, "table", { class: "cms-list" }, [
          el(doc, "thead", {}, [
            el(
              doc,
              "tr",
              {},
              ["Site", "Host", "Role", ""].map((text) => el(doc, "th", { scope: "col" }, [text])),
            ),
          ]),
          body,
        ]),
        gone,
      ]),
    ]),
  )
  void load()
}
