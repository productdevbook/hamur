import { Link, useAsyncData } from "@hamur/adapter-html"

export default function Moved(): string {
  const result = useAsyncData("moved", () => Promise.resolve("c765-handler-marker".toUpperCase()))
  return `<main><h1>Moved</h1><p>Data: ${result.data ?? "none"}</p>${Link({ to: "/", children: "Home" })}</main>`
}
