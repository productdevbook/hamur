import type { JSX } from "@solidjs/web"
import { Link } from "@hamur/adapter-solid"

export default function ProseA(props: { href?: string; children?: JSX.Element }) {
  const href = () => props.href ?? "#"
  return href().startsWith("/") ? (
    <Link to={href()} data-prose-a="">
      {props.children}
    </Link>
  ) : (
    <a href={href()} data-prose-a="">
      {props.children}
    </a>
  )
}
