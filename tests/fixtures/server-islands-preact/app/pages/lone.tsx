import { ServerIsland } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Lone() {
  return (
    <article>
      <h1>Lone</h1>
      <ServerIsland name="User" fallback={<p id="user-fallback">Loading the user</p>} />
    </article>
  )
}
