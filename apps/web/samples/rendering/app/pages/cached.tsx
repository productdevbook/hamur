import type { PageMeta } from "hamur/app"

export const meta = { rules: { swr: 60 } } satisfies PageMeta

export default function News() {
  return <h1>Latest news</h1>
}
