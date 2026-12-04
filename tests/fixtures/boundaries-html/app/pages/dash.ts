import { Outlet } from "@hamur/adapter-html"

export default function Dash(): string {
  return `<section><nav>Dash nav</nav>${Outlet()}</section>`
}
