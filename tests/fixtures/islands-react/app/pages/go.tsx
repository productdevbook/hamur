import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import GoToB from "../islands/GoToB.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Go() {
  return (
    <article>
      <h1>Go</h1>
      <Island component={GoToB} props={{}} />
    </article>
  )
}
