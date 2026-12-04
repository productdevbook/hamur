import { $fetch } from "hamur/app"
import { Link, useAsyncData } from "@hamur/adapter-html"

export default function CallsCached(): string {
  const result = useAsyncData("cached-count", () => $fetch<{ calls: number }>("/api/count"), {
    getCachedData: (key, app) => app.asyncData.get<{ calls: number }>(key)?.data,
  })
  return `<main><h1>Calls cached</h1><p>Calls: ${result.data?.calls ?? "loading"}</p>${Link({ to: "/about", children: "About" })}</main>`
}
