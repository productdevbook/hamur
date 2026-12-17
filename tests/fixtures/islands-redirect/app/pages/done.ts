import type { PageMeta } from "hamur/app"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Done(): string {
  return "<h1>Done</h1>"
}
