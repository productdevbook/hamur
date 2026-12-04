import { Outlet } from "@hamur/adapter-html"

export default function Docs(): string {
  return `<section><nav>Docs nav</nav>${Outlet()}</section>`
}
