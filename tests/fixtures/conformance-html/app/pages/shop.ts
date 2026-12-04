import { Outlet } from "@hamur/adapter-html"

export default function K61Shop(): string {
  return `<section><nav>K61 shop nav</nav>${Outlet()}</section>`
}
