import type { PageMeta } from "hamur/app"

export const meta = { scripts: false } satisfies PageMeta

export default function Page(): string {
  return "<h1>Script-free</h1>"
}
