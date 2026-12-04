import { Island } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Never() {
  return <Island component={Counter} props={{ start: 0, label: "x" }} on={"never" as "load"} />
}
