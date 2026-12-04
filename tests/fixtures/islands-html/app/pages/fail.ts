import { Outlet } from "@hamur/adapter-html"

export default function Fail(): string {
  return `<section><nav>Fail nav</nav>${Outlet()}</section>`
}
