import { collectionLabel } from "../src/label.ts"
import type { ListedCollection } from "../src/server/admin/api.ts"
import type { AdminState } from "../src/server/admin/shell.ts"
import { createApi, type Fetcher } from "./api.ts"
import { collectionsPage } from "./collections.ts"
import { dashboardPage } from "./dashboard.ts"
import { el } from "./dom.ts"
import { editorPage } from "./editor.ts"
import { listPage } from "./list.ts"
import { menusPage } from "./menus.ts"
import { redirectsPage } from "./redirects.ts"
import { settingsPage } from "./settings.ts"
import { sitesMenu, type Go } from "./sites.ts"
import { usersPage } from "./users.ts"

export type AdminPage =
  | { name: "dashboard" }
  | { name: "list"; collection: string }
  | { name: "entry"; collection: string; id: string }
  | { name: "collections" }
  | { name: "menus" }
  | { name: "redirects" }
  | { name: "settings" }
  | { name: "users" }
  | { name: "missing" }

const PAGES = ["collections", "menus", "redirects", "users", "settings"] as const

/** The page of a URL path below `base`. */
export function pageOf(base: string, pathname: string): AdminPage {
  if (pathname !== base && !pathname.startsWith(`${base}/`)) return { name: "missing" }
  const parts = pathname.slice(base.length).split("/").filter(Boolean).map(decodeURIComponent)
  if (!parts.length) return { name: "dashboard" }
  const page = parts.length === 1 ? PAGES.find((name) => name === parts[0]) : undefined
  if (page) return { name: page }
  if (parts[0] === "c" && parts.length === 2) return { name: "list", collection: parts[1]! }
  if (parts[0] === "c" && parts.length === 3) return { name: "entry", collection: parts[1]!, id: parts[2]! }
  return { name: "missing" }
}

/** Renders the admin into `#admin` and follows its links without a reload. */
export function mountAdmin(
  doc: Document,
  state: AdminState,
  fetcher: Fetcher,
  go: Go = (url) => doc.defaultView!.location.assign(url),
): void {
  const view = doc.defaultView!
  const api = createApi(state.base, fetcher)
  const main = el(doc, "main")
  const link = (label: string, path: string) => {
    const anchor = el(doc, "a", { href: `${state.base}${path}` }, [label])
    anchor.addEventListener("click", (event) => {
      event.preventDefault()
      open(path)
    })
    return el(doc, "li", {}, [anchor])
  }
  const links = () =>
    el(doc, "ul", {}, [
      link("Dashboard", ""),
      ...state.collections.map((one) => link(collectionLabel(one), `/c/${encodeURIComponent(one.name)}`)),
      link("Collections", "/collections"),
      ...(state.can.includes("Cms::menus") ? [link("Menus", "/menus")] : []),
      ...(state.can.includes("Cms::redirects") ? [link("Redirects", "/redirects")] : []),
      ...(state.can.includes("Cms::users") ? [link("Users", "/users")] : []),
      link("Settings", "/settings"),
      ...(state.platformRole
        ? [el(doc, "li", {}, [el(doc, "a", { href: `${state.base}/platform` }, ["Platform"])])]
        : []),
    ])
  const account = state.sites ? [sitesMenu(doc, api, go)] : []
  const nav = el(doc, "nav", { "aria-label": "Admin" }, [links(), ...account])
  let writes = 0
  const saved = ({ app: _, version: __, ...collection }: ListedCollection) => {
    writes++
    const at = state.collections.findIndex(({ name }) => name === collection.name)
    state.collections.splice(at === -1 ? state.collections.length : at, at === -1 ? 0 : 1, collection)
    nav.replaceChildren(links(), ...account)
  }
  const listed = (items: readonly ListedCollection[]) => {
    state.collections = items.map(({ app: _, version: __, ...collection }) => collection)
    nav.replaceChildren(links(), ...account)
  }
  const removed = (gone: string) => {
    writes++
    const at = state.collections.findIndex(({ name }) => name === gone)
    if (at !== -1) state.collections.splice(at, 1)
    nav.replaceChildren(links(), ...account)
  }
  const open = (path: string) => {
    view.history.pushState(null, "", `${state.base}${path}`)
    render()
  }
  let shows = 0
  const render = () => {
    const own = ++shows
    const page = pageOf(state.base, view.location.pathname)
    const collection =
      page.name === "list" || page.name === "entry"
        ? state.collections.find(({ name }) => name === page.collection)
        : undefined
    const context = { doc, api, base: state.base, open, separate: state.separate === true }
    const shown =
      page.name === "dashboard"
        ? dashboardPage(context).element
        : page.name === "collections"
          ? collectionsPage({
              doc,
              api,
              editable: state.can.includes("Cms::collections"),
              writes: () => writes,
              listed: (items) => own === shows && listed(items),
              saved,
              removed,
            }).element
          : page.name === "menus"
            ? menusPage(context).element
            : page.name === "redirects"
              ? redirectsPage(context).element
              : page.name === "users"
                ? usersPage({ ...context, noInvites: state.noInvites }).element
                : page.name === "settings"
                  ? settingsPage({
                      doc,
                      api,
                      editable: state.can.includes("Cms::settings"),
                      collections: state.collections,
                      domains: state.domains === true,
                    }).element
                  : collection && page.name === "list"
                    ? listPage({ ...context, collection }).element
                    : collection && page.name === "entry"
                      ? editorPage({ ...context, collection, id: page.id }).element
                      : el(doc, "p", { class: "cms-notice" }, ["No page of the admin is here."])
    main.replaceChildren(shown)
  }
  view.addEventListener("popstate", render)
  doc.getElementById("admin")!.replaceChildren(nav, main)
  render()
}
