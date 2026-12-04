import { Island } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.tsx"
import { PAGE_TEXT } from "../heavy.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Post() {
  return (
    <article>
      <h1>{PAGE_TEXT}</h1>
      <Island component={Counter} props={{ start: 2, label: "Likes" }} on="visible" />
    </article>
  )
}
