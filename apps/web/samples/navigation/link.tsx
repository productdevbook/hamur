import { Link, Navigate, defineLink, useLink } from "@hamur/adapter-react"
import type { ReactNode } from "react"

const NavLink = defineLink({ activeClass: "current", prefetchOn: "visibility" })

function ButtonLink({ to, children }: { to: string; children: ReactNode }) {
  const link = useLink(to, { replace: true })
  return (
    <a {...link.attrs} className={link.pending ? "button busy" : "button"}>
      {children}
    </a>
  )
}

export default function Menu() {
  return (
    <nav>
      <NavLink to="/blog">Blog</NavLink>
      <Link to="/docs" prefetchOn="render" prefetchedClass="ready">
        Docs
      </Link>
      <Link to={{ path: "/search", query: { q: "lamp" }, hash: "results" }}>Lamps</Link>
      <Link
        to="/help"
        pendingClass="busy"
        scroll={false}
        onBeforeNavigate={(nav) => nav.to?.path === "/help" && console.log(nav.type)}
      >
        Help
      </Link>
      <Link to="https://example.com" external>
        Example
      </Link>
      <Link to="/tab">
        {(link) => (
          <button type="button" aria-pressed={link.active} onClick={(event) => void link.navigate(event)}>
            Tab
          </button>
        )}
      </Link>
      <ButtonLink to="/pricing">Pricing</ButtonLink>
    </nav>
  )
}

export function Old() {
  return <Navigate to="/new" replace />
}
