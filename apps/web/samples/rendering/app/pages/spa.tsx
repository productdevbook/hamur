import type { PageMeta } from "hamur/app"

export const meta = { ssr: false } satisfies PageMeta

export default function Editor() {
  return <textarea defaultValue={localStorage.getItem("draft") ?? ""} />
}
