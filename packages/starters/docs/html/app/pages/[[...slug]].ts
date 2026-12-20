import { Link, useAsyncData } from "@hamur/adapter-html"
import type { NavigationItem } from "@hamur/content/query"
import { ContentRenderer, useContentPage } from "@hamur/content/html"
import { getNavigation } from "#server"
import { escapeHtml } from "../../shared/html.ts"

function sidebar(items: NavigationItem[]): string {
  const entries = items.map(
    (item) =>
      `<li>${Link({ to: item.path, children: escapeHtml(item.title) })}${item.children?.length ? sidebar(item.children) : ""}</li>`,
  )
  return `<ul>${entries.join("")}</ul>`
}

export default function Page(): string {
  const { data: navigation = [] } = useAsyncData(getNavigation)
  const page = useContentPage("docs")
  return `<div style="display:flex;gap:2rem">
  <nav>${sidebar(navigation)}</nav>
  <main>${page ? ContentRenderer({ value: page }) : ""}</main>
</div>`
}
