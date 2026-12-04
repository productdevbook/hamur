import { Island } from "@hamur/adapter-solid"
import type { PageMeta } from "hamur/app"
import Broken from "../../islands/Broken.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function FailIsland() {
  return (
    <article>
      <h1>Island page ok</h1>
      <Island component={Broken} props={{ label: "broken" }} />
    </article>
  )
}
