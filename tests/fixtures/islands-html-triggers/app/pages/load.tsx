import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Tally from "#app/islands/html/Tally"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Page() {
  return (
    <main>
      <h1>load</h1>
      <Island component={Tally} props={{ id: "tally", label: "load" }} on={"load"} />
    </main>
  )
}
