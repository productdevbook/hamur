import { Link } from "@hamur/adapter-react"
import type { LinkTarget } from "hamur/app"

export function NavItem<T extends string>({ to, label }: { to: LinkTarget<T>; label: string }) {
  return <Link to={to}>{label}</Link>
}

export const nav = <NavItem to="/blog/hello" label="A post" />
