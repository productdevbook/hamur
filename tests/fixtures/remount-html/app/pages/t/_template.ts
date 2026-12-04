import { Outlet } from "@hamur/adapter-html"

export default function Frame(): string {
  return `<div><button type="button">Template count 0</button>${Outlet()}</div>`
}
