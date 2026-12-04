import { Link, Outlet, useData } from "@hamur/adapter-html"

export default function K77(): string {
  return `<main><h1>K77</h1><p>Data: ${JSON.stringify(useData())}</p><p>${Link({ to: "/k77/child", children: "K77 child" })}</p><p>${Link({ to: "/k77/other", children: "K77 other" })}</p>${Outlet()}</main>`
}
