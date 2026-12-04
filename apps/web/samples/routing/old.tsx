import type { PageMeta } from "hamur/app"

export const meta = { redirect: { to: "/pricing", status: 301 } } satisfies PageMeta

export default function Old() {
  return null
}
