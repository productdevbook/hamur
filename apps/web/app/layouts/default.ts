import { Link, useAsyncData, useHead, useRuntimeConfig } from "@hamur/adapter-html"
import type { HtmlProps } from "@hamur/adapter-html"
import { queryCollectionNavigation } from "@hamur/content/query"
import type { NavigationItem } from "@hamur/content/query"
import { escapeHtml } from "../../lib/html.ts"
import { ICONS, controls, logo, productSwitch, searchButton, searchDialog } from "../../lib/shell.ts"
import { versionBanner } from "../../lib/majors.ts"
import type { OlderMajor } from "../../lib/majors.ts"
import { GUIDE, OFF_SIDEBAR, ORDER_PREFIX, humanize } from "../../lib/nav-groups.ts"
import { styles } from "../../lib/styles.ts"

const OVERVIEW = "Overview"

interface Group {
  title: string
  items: Array<{ title: string; path: string }>
}

const nameOf = (item: NavigationItem) => item.stem.split("/").at(-1)!

/** The pages of a folder in order, its subfolders flattened into it; a folder with an `index` page lists it where `index.md` sorts among the unnumbered file names. */
function pagesOf(items: NavigationItem[]): Group["items"] {
  return items.flatMap((item) => {
    if (!item.children) return [{ title: item.title, path: item.path }]
    const own = { title: item.title, path: item.path }
    const before = item.children.findIndex(
      (child) => !ORDER_PREFIX.test(nameOf(child)) && nameOf(child).localeCompare("index") > 0,
    )
    const at = item.directoryIndex === true ? (before < 0 ? item.children.length : before) : -1
    const pages = item.children.map((child) => pagesOf([child]))
    return at < 0 ? pages.flat() : [...pages.slice(0, at).flat(), own, ...pages.slice(at).flat()]
  })
}

/** The pages at the top level make the first group; each folder is a group of its own after it. */
function groups(tree: NavigationItem[]): Group[] {
  const guide = {
    title: GUIDE,
    items: tree.filter((item) => !item.children).map(({ title, path }) => ({ title, path })),
  }
  const folders = tree
    .filter((item) => item.children && !OFF_SIDEBAR.has(nameOf(item)))
    .map((item) => ({ title: humanize(item.stem), items: pagesOf([item]) }))
  return guide.items.length ? [guide, ...folders] : folders
}

function nav(tree: NavigationItem[], current: string): string {
  const first = groups(tree)[0]?.items[0]?.path ?? "/"
  const overview: Group = {
    title: OVERVIEW,
    items: [
      { title: "Home", path: "/" },
      { title: "Docs", path: first },
      { title: "Roadmap", path: "/roadmap" },
    ],
  }
  const body = [overview, ...groups(tree)]
    .map((group) => {
      const links = group.items
        .map(
          (item) =>
            `<li>${Link({ to: item.path, class: "ds-link", children: escapeHtml(item.title), ...(item.path === current ? { "aria-current": "page" } : {}) })}</li>`,
        )
        .join("")
      return `<div class="ds-group"><h2 class="ds-group-title">${escapeHtml(group.title)}</h2><ul>${links}</ul></div>`
    })
    .join("")
  return `<nav class="ds-nav" aria-label="Docs">${body}</nav>`
}

export default function DefaultLayout({ route, children }: HtmlProps): string {
  useHead({ style: [{ innerHTML: styles, key: "docs" }] })
  const { data } = useAsyncData<NavigationItem[]>("docs:navigation", () =>
    queryCollectionNavigation("docs", ["directoryIndex"]),
  )
  const menu = nav(data ?? [], route.path)
  const older = useRuntimeConfig().public.docsOlderMajor as OlderMajor | undefined
  return `<div class="ds">
  <a href="#main" class="ds-skip">Skip to content</a>
  ${older ? versionBanner(older, route.path, escapeHtml) : ""}
  <div class="ds-accent" aria-hidden="true"></div>
  <div class="ds-topbar">
    <button type="button" class="ds-icon ds-narrow" data-nav-open aria-label="Open navigation" aria-haspopup="dialog">${ICONS.menu}</button>
    <span class="ds-narrow">${logo()}</span>
    ${searchButton(true)}
    ${controls()}
  </div>
  <dialog class="ds-sheet" data-nav aria-label="Navigation">
    <div class="ds-sheet-head">${logo()}<button type="button" class="ds-icon" data-nav-close aria-label="Close navigation">${ICONS.close}</button></div>
    ${productSwitch()}
    ${menu}
  </dialog>
  <div class="ds-frame">
    <aside class="ds-side" aria-label="Site">
      ${logo()}
      ${productSwitch()}
      ${searchButton(false)}
      <div class="ds-side-controls">${controls()}</div>
      ${menu}
    </aside>
    ${children}
  </div>
  ${searchDialog()}
</div>`
}
