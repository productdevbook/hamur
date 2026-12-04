import type { ComponentChildren } from "preact"
import { Link } from "@hamur/adapter-preact"

export default function ProseA({ href = "#", children }: { href?: string; children?: ComponentChildren }) {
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
