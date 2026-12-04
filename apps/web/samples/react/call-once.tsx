import { callOnce } from "@hamur/adapter-react"
import { $fetch } from "hamur/app"

export default function Article() {
  void callOnce("article-visit", () => $fetch("/api/visits", { method: "POST" }))
  return <h1>An article</h1>
}
