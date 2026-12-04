import { Outlet } from "@hamur/adapter-html"

export default function Shop(): string {
  return `<section><nav>Shop nav</nav>${Outlet()}</section>`
}
