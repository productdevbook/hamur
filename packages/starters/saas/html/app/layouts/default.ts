import { Link } from "@hamur/adapter-html"
import type { HtmlProps } from "@hamur/adapter-html"
import { useUserSession } from "@hamur/auth/html"
import { escapeHtml } from "../../shared/html.ts"

export default function DefaultLayout({ children }: HtmlProps): string {
  const { loggedIn, user } = useUserSession()
  const account = loggedIn
    ? `<button type="button" data-logout>Log out ${escapeHtml(user?.name ?? "")}</button>`
    : Link({ to: "/login", children: "Log in" })
  return `<div>
  <header>
    <nav>${Link({ to: "/", children: "{{name}}" })} ${Link({ to: "/dashboard", children: "Dashboard" })} ${account}</nav>
  </header>
  ${children}
</div>`
}
