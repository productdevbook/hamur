import type { PageMeta } from "hamur/app"

export const meta = { ssr: false } satisfies PageMeta

export default function Page(): string {
  return "<h1>Single-page app</h1>"
}
