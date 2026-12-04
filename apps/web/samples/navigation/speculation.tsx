import type { PageMeta } from "hamur/app"

export const meta = { scripts: false, rules: { speculation: false } } satisfies PageMeta

export default function Counter() {
  return <p>This page counts a view on every GET, so the browser must not load it ahead.</p>
}
