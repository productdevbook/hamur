import { Link, Outlet } from "@hamur/adapter-html"

export const meta = { layout: "matches" }

export default function Matches(): string {
  return `<section><h1>Matches</h1><p>${Link({ to: "/matches/child", children: "Matches child" })}</p><p>${Link({ to: "/matches", children: "Matches parent" })}</p>${Outlet()}</section>`
}
