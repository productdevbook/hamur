import type { PageMeta } from "hamur/app"
import { useState } from "react"

export const meta = { hydrate: "full" } satisfies PageMeta

export default function Editor() {
  const [text, setText] = useState("")
  return <textarea aria-label="Draft" value={text} onChange={(event) => setText(event.target.value)} />
}
