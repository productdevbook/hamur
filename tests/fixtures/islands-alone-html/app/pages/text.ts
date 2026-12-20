import type { PageMeta } from "hamur/app"

export const meta = { layout: "wide" } satisfies PageMeta

export default function Text(): string {
  return "<h1>ALONE_TEXT</h1>"
}
