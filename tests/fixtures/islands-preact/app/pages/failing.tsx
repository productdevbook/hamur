import { Island } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"
import BrowserBroken from "../islands/BrowserBroken.tsx"
import Counter from "../islands/Counter.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Failing() {
  return (
    <main>
      <h1>Failing</h1>
      <Island component={Counter} props={{ start: 1, label: "Preact" }} />
      <Island component={BrowserBroken} props={{}} />
    </main>
  )
}
