import { Outlet } from "@hamur/adapter-html"
import "./assets/root.css"

export default function App(): string {
  return `<div title="ALONE_ROOT">${Outlet()}</div>`
}
