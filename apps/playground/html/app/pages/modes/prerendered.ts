import type { PageMeta } from "hamur/app"

export const meta = { rules: { prerender: true } } satisfies PageMeta

export default function Page(): string {
  return "<h1>Prerendered</h1>"
}
