import { Island } from "@hamur/adapter-solid"
import type { PageMeta } from "hamur/app"
import Panel from "../islands/Panel.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Nested() {
  return <Island component={Panel} />
}
