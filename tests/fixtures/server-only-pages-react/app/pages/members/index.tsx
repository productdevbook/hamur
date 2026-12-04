import type { PageMeta } from "hamur/app"

export const meta = { serverOnly: true } satisfies PageMeta

export default function Members() {
  return <h1>Members only</h1>
}
