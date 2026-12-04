import { Outlet } from "@hamur/adapter-html"

export default function App(): string {
  return `<div>${Outlet()}</div>`
}
