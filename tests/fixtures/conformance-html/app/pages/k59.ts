import { Link, Outlet, read } from "@hamur/adapter-html"
import { loadK59 } from "#server"

export const meta = { layout: "k59" }

export const reads = { k59: read(loadK59) }

export default function K59(): string {
  return `<section><h1>K59</h1><p>${Link({ to: "/k59/child", children: "K59 child" })}</p><p>${Link({ to: "/k59", children: "K59 parent" })}</p><button type="button" data-k59="a">Refresh a</button><button type="button" data-k59="all">Refresh all</button>${Outlet()}</section>`
}
