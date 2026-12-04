import type { PageMeta } from "hamur/app"

export const meta = { serverOnly: true } satisfies PageMeta

export default function Page(): string {
  return "<h1>Server-only</h1>"
}
