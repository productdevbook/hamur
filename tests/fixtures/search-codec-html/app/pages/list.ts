import { Link, useRoute } from "@hamur/adapter-html"

export const searchRetain = ["view"]

export default function List(): string {
  const route = useRoute()
  return `<pre>${JSON.stringify(route.search)}</pre>${Link({ to: "/list", query: (prev: { page?: number }) => ({ ...prev, page: 2 }), children: "next" })}`
}
