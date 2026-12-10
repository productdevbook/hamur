import { Await, useData } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"

export const meta = { rules: { stream: true } } satisfies PageMeta

export default function SlowPlain() {
  const { late } = useData<{ late: Promise<string> }>()
  return (
    <main>
      <h1>Slow plain</h1>
      <Await resolve={late} fallback={<p>Pending</p>}>
        {(text) => <p id="late">{text}</p>}
      </Await>
    </main>
  )
}
