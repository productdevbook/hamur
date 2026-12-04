import { serverIsland } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Lone(): string {
  return `<article>
<h1>Lone</h1>
${serverIsland("User", {}, { fallback: '<p id="user-fallback">Loading the user</p>' })}
</article>`
}
