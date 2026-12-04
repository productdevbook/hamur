import { Link, useAsyncData } from "@hamur/adapter-html"

export default function Local(): string {
  const count = 2
  const result = useAsyncData("local", () => Promise.resolve(`c765-local-marker-${count}`))
  return `<main><h1>Local</h1><p>Data: ${result.data ?? "none"}</p>${Link({ to: "/", children: "Home" })}</main>`
}
