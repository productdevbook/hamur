import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Translated from "../islands/Translated.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Page() {
  return (
    <main>
      <h1>translated</h1>
      <Island component={Translated} />
    </main>
  )
}
