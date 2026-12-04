import { Link, Outlet, useData } from "@hamur/adapter-html"

export default function Parent(): string {
  return `<section><h1>Parent</h1><p>Parent data: ${JSON.stringify(useData())}</p><p>${Link({ to: "/nested/child", children: "Child" })}</p><p>${Link({ to: "/nested", children: "Parent" })}</p>${Outlet()}</section>`
}
