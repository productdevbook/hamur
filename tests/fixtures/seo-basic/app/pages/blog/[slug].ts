import { Link, useData } from "@hamur/adapter-html"

export default function Post(): string {
  const data = useData<{ title: string }>()
  return `<main><h1>${data.title}</h1>${Link({ to: "/blog/other?utm=x", children: "Other" })}</main>`
}
