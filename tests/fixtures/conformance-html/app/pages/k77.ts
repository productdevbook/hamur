import { Link, Outlet, read, useData } from "@hamur/adapter-html"
import { k77Read } from "#server"

export const reads = { value: read(k77Read, { from: "k77" }) }

export default function K77(): string {
  return `<main><h1>K77</h1><p>Data: ${JSON.stringify(useData(reads))}</p><p>${Link({ to: "/k77/child", children: "K77 child" })}</p><p>${Link({ to: "/k77/other", children: "K77 other" })}</p>${Outlet()}</main>`
}
