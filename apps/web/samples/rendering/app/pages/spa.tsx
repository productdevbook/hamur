import type { PageMeta } from "hamur/app"

export const meta = { ssr: false, head: { title: "Editor" } } satisfies PageMeta

export default function Editor() {
  return <textarea defaultValue={localStorage.getItem("draft") ?? ""} />
}
