import { Link, useData, useServerSeoMeta } from "@hamur/adapter-html"

export default function Post(): string {
  const data = useData<{ title: string }>()
  useServerSeoMeta({ ogTitle: `srv-og-${data.title}` })
  return `<main><h1>${data.title}</h1>${Link({ to: "/blog/a", children: "Post a" })}${Link({ to: "/blog/b", children: "Post b" })}</main>`
}
