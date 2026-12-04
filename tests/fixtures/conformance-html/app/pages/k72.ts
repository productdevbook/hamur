import { Link, useAsyncData, useRoute } from "@hamur/adapter-html"
import { k72Item } from "#server"

export default function K72(): string {
  const route = useRoute()
  const { data } = useAsyncData(k72Item, () => ({ id: String(route.query.id ?? "a") }))
  return `<main><h1>K72</h1><p>Item: ${data?.id ?? "loading"}</p>${Link({ to: "/k72?id=b", children: "Item b" })}${Link({ to: "/k73", children: "Go away" })}</main>`
}
