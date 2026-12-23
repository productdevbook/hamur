import { Link, Outlet } from "@hamur/adapter-html"

export const meta = { layout: false }

export default function Gallery(): string {
  return `<main><h1>Gallery</h1>${Link({ to: "/picture/one", children: "Open picture" })}${Outlet({ name: "modal" })}</main>`
}
