import { Link, Outlet, useMatches } from "@hamur/adapter-html"

export default function Parent(): string {
  const data = useMatches().find((match) => match.name === "nested")?.data ?? null
  return `<section><h1>Parent</h1><p>Parent data: ${JSON.stringify(data)}</p><p>${Link({ to: "/nested/child", children: "Child" })}</p><p>${Link({ to: "/nested", children: "Parent" })}</p>${Outlet()}</section>`
}
