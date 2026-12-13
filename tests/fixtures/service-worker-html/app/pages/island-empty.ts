import type { PageMeta } from "hamur/app"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function IslandEmpty(): string {
  return `<main><h1>No island</h1></main>`
}
