import { Outlet } from "@hamur/adapter-html"
import "./assets/main.css"

export default function App(): string {
  return `<div>${Outlet()}</div>`
}
