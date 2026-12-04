import { Link } from "@hamur/adapter-react"
import type { ReactNode } from "react"

export default function ProseA({ href = "#", children }: { href?: string; children?: ReactNode }) {
  return href.startsWith("/") ? (
    <Link to={href} className="docs-link">
      {children}
    </Link>
  ) : (
    <a href={href} className="docs-link external">
      {children}
    </a>
  )
}
