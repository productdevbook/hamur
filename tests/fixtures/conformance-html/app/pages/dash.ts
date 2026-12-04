import { Outlet } from "@hamur/adapter-html"

export default function K61Dash(): string {
  return `<section><nav>K61 dash nav</nav>${Outlet()}</section>`
}
