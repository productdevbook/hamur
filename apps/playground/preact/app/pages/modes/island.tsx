import { Island } from "@hamur/adapter-preact"
import Counter from "../../islands/Counter.tsx"

export const meta = { hydrate: "islands" }

export default function Page() {
  return (
    <article>
      <h1>Island page</h1>
      <Island component={Counter} props={{ start: 2 }} on="visible" />
    </article>
  )
}
