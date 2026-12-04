import { Island } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function UnknownDirective() {
  return <Island component={Counter} props={{ start: 0, label: "x" }} on={"hover" as "load"} />
}
