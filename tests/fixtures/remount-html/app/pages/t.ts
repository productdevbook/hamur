import { Outlet } from "@hamur/adapter-html"

export default function Frame(): string {
  return `<section><button type="button">Layout count 0</button>${Outlet()}</section>`
}
