import { isForm } from "../src/form.ts"
import { collectionLabel } from "../src/label.ts"
import type { ListedCollection } from "../src/server/admin/api.ts"
import type { AdminState } from "../src/server/admin/shell.ts"
import { createApi, type Fetcher } from "./api.ts"
import { auditPage } from "./audit.ts"
import { collectionsPage } from "./collections.ts"
import { commentsPage } from "./comments.ts"
import { dashboardPage } from "./dashboard.ts"
import { el } from "./dom.ts"
import { editorPage } from "./editor.ts"
import type { Extensions } from "./extensions.ts"
import { listPage } from "./list.ts"
import { createMediaClient } from "./media-client.ts"
import { mediaPage } from "./media.ts"
import { menusPage } from "./menus.ts"
import { redirectsPage } from "./redirects.ts"
import { revisionsPage } from "./revisions.ts"
import { settingsPage } from "./settings.ts"
import { allSitesLink } from "./sites.ts"
import { submissionsPage } from "./submissions.ts"
import { trashPage } from "./trash.ts"
import { usersPage } from "./users.ts"

export type AdminPage =
  | { name: "dashboard" }
  | { name: "list"; collection: string }
  | { name: "entry"; collection: string; id: string }
  | { name: "revisions"; collection: string; id: string }
  | { name: "new"; collection: string }
  | { name: "collections" }
  | { name: "comments" }
  | { name: "media" }
  | { name: "menus" }
  | { name: "redirects" }
  | { name: "trash" }
  | { name: "audit" }
  | { name: "settings" }
  | { name: "users" }
  | { name: "missing" }

/** Never a name with a hyphen, which is a page of an extension. */
export const PAGES = [
  "collections",
  "comments",
  "media",
  "menus",
  "redirects",
  "trash",
  "audit",
  "users",
  "settings",
] as const

const decoded = (part: string): string | undefined => {
  try {
    return decodeURIComponent(part)
  } catch {
    return undefined
  }
}

/** The page of a URL path below `base`; none for one that is not valid percent-encoded text. */
export function pageOf(base: string, pathname: string): AdminPage {
  if (pathname !== base && !pathname.startsWith(`${base}/`)) return { name: "missing" }
  const parts = pathname.slice(base.length).split("/").filter(Boolean).map(decoded)
  if (parts.includes(undefined)) return { name: "missing" }
  if (!parts.length) return { name: "dashboard" }
  const page = parts.length === 1 ? PAGES.find((name) => name === parts[0]) : undefined
  if (page) return { name: page }
  if (parts[0] === "c" && parts.length === 2) return { name: "list", collection: parts[1]! }
  if (parts[0] === "c" && parts.length === 3) return { name: "entry", collection: parts[1]!, id: parts[2]! }
  if (parts[0] === "c" && parts.length === 4 && parts[3] === "revisions")
    return { name: "revisions", collection: parts[1]!, id: parts[2]! }
  if (parts[0] === "new" && parts.length === 2) return { name: "new", collection: parts[1]! }
  return { name: "missing" }
}

/** Renders the admin into `#admin` and follows its links without a reload; `extensions` are those of the site. */
export function mountAdmin(doc: Document, state: AdminState, fetcher: Fetcher, extensions?: Extensions): void {
  const view = doc.defaultView!
  const api = createApi(state.base, fetcher)
  const media = state.can.includes("Cms::media") ? createMediaClient(api, fetcher) : undefined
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
      ...state.collections
        .filter(({ schema }) => state.can.includes("Cms::collections") || !isForm(schema))
        .map((one) => link(collectionLabel(one), `/c/${encodeURIComponent(one.name)}`)),
      link("Collections", "/collections"),
      ...(state.can.includes("Cms::collections") ? [link("Comments", "/comments")] : []),
      ...(media ? [link("Media", "/media")] : []),
      ...(state.can.includes("Cms::menus") ? [link("Menus", "/menus")] : []),
      ...(state.can.includes("Cms::redirects") ? [link("Redirects", "/redirects")] : []),
      ...(extensions?.pages.map(({ title, path }) => link(title, `/${path}`)) ?? []),
      link("Trash", "/trash"),
      ...(state.can.includes("Cms::users") && state.can.includes("Cms::settings") ? [link("Audit log", "/audit")] : []),
      ...(state.can.includes("Cms::users") ? [link("Users", "/users")] : []),
      link("Settings", "/settings"),
      ...(state.platformRole
        ? [el(doc, "li", {}, [el(doc, "a", { href: `${state.base}/platform` }, ["Platform"])])]
        : []),
      ...(state.allSites === undefined ? [] : [el(doc, "li", {}, [allSitesLink(doc, state.allSites)])]),
    ])
  const nav = el(doc, "nav", { "aria-label": "Admin" }, [links()])
  let writes = 0
  const saved = ({ app: _, version: __, ...collection }: ListedCollection) => {
    writes++
    const at = state.collections.findIndex(({ name }) => name === collection.name)
    state.collections.splice(at === -1 ? state.collections.length : at, at === -1 ? 0 : 1, collection)
    nav.replaceChildren(links())
  }
  const listed = (items: readonly ListedCollection[]) => {
    state.collections = items.map(({ app: _, version: __, ...collection }) => collection)
    nav.replaceChildren(links())
  }
  const removed = (gone: string) => {
    writes++
    const at = state.collections.findIndex(({ name }) => name === gone)
    if (at !== -1) state.collections.splice(at, 1)
    nav.replaceChildren(links())
  }
  const open = (path: string) => {
    if (!mayLeave()) return
    view.history.pushState(null, "", `${state.base}${path}`)
    render()
  }
  let shows = 0
  let edited: ReturnType<typeof editorPage> | undefined
  let address = view.location.href
  const mayLeave = () =>
    !edited?.isDirty() || view.confirm("Leave this entry? What you changed since the last save is lost.")
  const editor = (opened: ReturnType<typeof editorPage>) => {
    edited = opened
    return opened.element
  }
  const render = () => {
    const own = ++shows
    edited?.leave()
    edited = undefined
    address = view.location.href
    const page = pageOf(state.base, view.location.pathname)
    const collection =
      page.name === "list" || page.name === "entry" || page.name === "new"
        ? state.collections.find(
            ({ name, schema }) => name === page.collection && (page.name === "list" || !isForm(schema)),
          )
        : undefined
    const context = {
      doc,
      api,
      base: state.base,
      open,
      separate: state.separate === true,
      timeZone: state.timeZone,
    }
    const shown =
      page.name === "dashboard"
        ? dashboardPage(context).element
        : page.name === "collections"
          ? collectionsPage({
              doc,
              api,
              editable: state.can.includes("Cms::collections"),
              separate: state.separate === true,
              kinds: extensions?.kinds,
              writes: () => writes,
              listed: (items) => own === shows && listed(items),
              saved,
              removed,
            }).element
          : page.name === "media" && media
            ? mediaPage({ ...context, media }).element
            : page.name === "menus"
              ? menusPage(context).element
              : page.name === "redirects"
                ? redirectsPage(context).element
                : page.name === "trash"
                  ? trashPage({ ...context, collections: state.collections }).element
                  : page.name === "audit"
                    ? auditPage(context).element
                    : page.name === "revisions"
                      ? revisionsPage({ ...context, collection: page.collection, id: page.id }).element
                      : page.name === "users"
                        ? usersPage({ ...context, noInvites: state.noInvites }).element
                        : page.name === "settings"
                          ? settingsPage({
                              doc,
                              api,
                              editable: state.can.includes("Cms::settings"),
                              collections: state.collections,
                              files: state.files ?? [],
                              domains: state.domains === true,
                              exports: state.exports === true,
                              zoned: (timeZone) => void (state.timeZone = timeZone),
                              panels: () => extensions?.panels(open) ?? [],
                            }).element
                          : collection && page.name === "list"
                            ? (isForm(collection.schema) ? submissionsPage : listPage)({ ...context, collection })
                                .element
                            : collection && (page.name === "entry" || page.name === "new")
                              ? editor(
                                  editorPage({
                                    ...context,
                                    fetcher,
                                    collection,
                                    blocks: state.blocks,
                                    markdown: state.markdown === true,
                                    media,
                                    extensions,
                                    ...(page.name === "entry" ? { id: page.id } : {}),
                                    created: (path) => {
                                      if (own !== shows) return
                                      view.history.replaceState(null, "", `${state.base}${path}`)
                                      address = view.location.href
                                    },
                                  }),
                                )
                              : page.name === "comments"
                                ? commentsPage({ ...context, collections: state.collections }).element
                                : (extensions?.page(
                                    view.location.pathname.slice(state.base.length).replace(/^\/+|\/+$/g, ""),
                                    open,
                                  ) ?? el(doc, "p", { class: "cms-notice" }, ["No page of the admin is here."]))
    main.replaceChildren(shown)
  }
  view.addEventListener("popstate", () => {
    if (mayLeave()) render()
    else view.history.pushState(null, "", address)
  })
  view.addEventListener("beforeunload", (event) => {
    if (edited?.isDirty()) event.preventDefault()
  })
  doc.getElementById("admin")!.replaceChildren(nav, main)
  render()
}
