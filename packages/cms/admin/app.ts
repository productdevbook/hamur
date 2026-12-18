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

export type AdminPage =
  | { name: "dashboard" }
  | { name: "list"; collection: string }
  | { name: "entry"; collection: string; id: string }
  | { name: "new"; collection: string }
  | { name: "collections" }
  | { name: "menus" }
  | { name: "redirects" }
  | { name: "settings" }
  | { name: "missing" }

/** The page of a URL path below `base`. */
export function pageOf(base: string, pathname: string): AdminPage {
  if (pathname !== base && !pathname.startsWith(`${base}/`)) return { name: "missing" }
  const parts = pathname.slice(base.length).split("/").filter(Boolean).map(decodeURIComponent)
  if (!parts.length) return { name: "dashboard" }
  if (
    parts.length === 1 &&
    (parts[0] === "collections" || parts[0] === "menus" || parts[0] === "redirects" || parts[0] === "settings")
  )
    return { name: parts[0] }
  if (parts[0] === "c" && parts.length === 2) return { name: "list", collection: parts[1]! }
  if (parts[0] === "c" && parts.length === 3) return { name: "entry", collection: parts[1]!, id: parts[2]! }
  if (parts[0] === "new" && parts.length === 2) return { name: "new", collection: parts[1]! }
  return { name: "missing" }
}

/** Renders the admin into `#admin` and follows its links without a reload. */
export function mountAdmin(doc: Document, state: AdminState, fetcher: Fetcher): void {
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
      ...(state.role === "admin" || state.role === "editor"
        ? [link("Menus", "/menus"), link("Redirects", "/redirects")]
        : []),
      link("Settings", "/settings"),
    ])
  const nav = el(doc, "nav", { "aria-label": "Admin" }, [links()])
  const saved = ({ app: _, version: __, ...collection }: ListedCollection) => {
    const at = state.collections.findIndex(({ name }) => name === collection.name)
    state.collections.splice(at === -1 ? state.collections.length : at, at === -1 ? 0 : 1, collection)
    nav.replaceChildren(links())
  }
  const listed = (items: readonly ListedCollection[]) => {
    state.collections = items.map(({ app: _, version: __, ...collection }) => collection)
    nav.replaceChildren(links())
  }
  const removed = (gone: string) => {
    const at = state.collections.findIndex(({ name }) => name === gone)
    if (at !== -1) state.collections.splice(at, 1)
    nav.replaceChildren(links())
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
      page.name === "list" || page.name === "entry" || page.name === "new"
        ? state.collections.find(({ name }) => name === page.collection)
        : undefined
    const context = { doc, api, base: state.base, open }
    const shown =
      page.name === "dashboard"
        ? dashboardPage(context).element
        : page.name === "collections"
          ? collectionsPage({
              doc,
              api,
              role: state.role,
              listed: (items) => own === shows && listed(items),
              saved,
              removed,
            }).element
          : page.name === "menus"
            ? menusPage(context).element
            : page.name === "redirects"
              ? redirectsPage(context).element
              : page.name === "settings"
                ? settingsPage({ doc, api, role: state.role, collections: state.collections }).element
                : collection && page.name === "list"
                  ? listPage({ ...context, collection }).element
                  : collection && (page.name === "entry" || page.name === "new")
                    ? editorPage({
                        ...context,
                        collection,
                        blocks: state.blocks,
                        ...(page.name === "entry" ? { id: page.id } : {}),
                        created: (path) => {
                          if (own === shows) view.history.replaceState(null, "", `${state.base}${path}`)
                        },
                      }).element
                    : el(doc, "p", { class: "cms-notice" }, ["No page of the admin is here."])
    main.replaceChildren(shown)
  }
  view.addEventListener("popstate", render)
  doc.getElementById("admin")!.replaceChildren(nav, main)
  render()
}
