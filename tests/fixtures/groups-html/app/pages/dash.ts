import { Link, Outlet } from "@hamur/adapter-html"

export default function Dash(): string {
  return `<section><h1>Dash</h1><nav>${Link({ to: "/dash/a", children: "Open A" })}${Link({ to: "/dash/settings", children: "Open Settings" })}${Link({ to: "/dash/broken", children: "Open Broken" })}${Link({ to: "/dash/slow", children: "Open Slow" })}</nav><div id="main">${Outlet()}</div><aside id="team">${Outlet({ name: "team" })}</aside>${Outlet({ name: "nope" })}</section>`
}
