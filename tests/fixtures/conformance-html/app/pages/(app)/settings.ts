import { Link, useRoute } from "@hamur/adapter-html"

export default function K62Settings(): string {
  const route = useRoute()
  return `<main><h1>K62 Settings</h1><p>K62 groups: ${route.groups.join(",")}</p><p>${Link({ to: "/profile", children: "K62 profile" })}</p></main>`
}
