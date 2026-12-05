import type { PageMeta } from "hamur/app"

export const meta = { rules: { swr: 60 } } satisfies PageMeta

export default function Page(): string {
  return "<h1>Cached</h1>"
}
