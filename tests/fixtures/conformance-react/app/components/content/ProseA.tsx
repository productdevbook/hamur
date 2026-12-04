import type { ReactNode } from "react"
import { Link } from "@hamur/adapter-react"

export default function ProseA({ href = "#", children }: { href?: string; children?: ReactNode }) {
  return href.startsWith("/") ? (
    <Link to={href} data-prose-a="">
      {children}
    </Link>
  ) : (
    <a href={href} data-prose-a="">
      {children}
    </a>
  )
}
