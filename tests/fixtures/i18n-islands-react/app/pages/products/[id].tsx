import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Greeting from "../../islands/Greeting.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Product() {
  return (
    <main>
      <Island component={Greeting} />
    </main>
  )
}
