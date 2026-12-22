import { Link, Outlet, read } from "@hamur/adapter-html"
import { loadMatches } from "#server"

export const meta = { layout: "matches" }

export const reads = { matches: read(loadMatches) }

export default function Matches(): string {
  return `<section><h1>Matches</h1><p>${Link({ to: "/matches/child", children: "Matches child" })}</p><p>${Link({ to: "/matches", children: "Matches parent" })}</p>${Outlet()}</section>`
}
