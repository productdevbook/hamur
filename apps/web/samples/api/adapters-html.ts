import { ErrorBoundary, Link, Outlet, read, useData, useHead } from "@hamur/adapter-html"
import { useNavigation, useRoute, useState } from "@hamur/adapter-html"
import type { HtmlProps, NavigationState } from "@hamur/adapter-html"
import { getSite } from "#server"

export const reads = { site: read(getSite) }

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

const busy = (navigation: NavigationState) => navigation.state === "loading"

export default function Layout({ route, children }: HtmlProps): string {
  const { site } = useData(reads)
  const clicks = useState("clicks", 0)
  useHead({ title: site.title })
  return `<nav>${Link({ to: "/", children: "Home" })}</nav>
<main data-path="${escape(useRoute().path)}" data-route="${escape(route.name)}" data-busy="${busy(useNavigation())}">
${ErrorBoundary({ children: () => children ?? Outlet(), fallback: ({ error }) => `<p>${escape(error)}</p>` })}
</main>
<p>${escape(clicks.value)} clicks</p>`
}
