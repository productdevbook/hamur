import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Post() {
  return (
    <article>
      <h1>A post</h1>
      <p>Only the button below ships JavaScript.</p>
      <Island component={Counter} props={{ start: 2 }} on="visible" />
    </article>
  )
}
