import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Likes() {
  return (
    <article>
      <h1>Likes</h1>
      <Island component={Counter} props={{ start: 0 }} on="only" fallback={<p>Loading the likes</p>} />
    </article>
  )
}
