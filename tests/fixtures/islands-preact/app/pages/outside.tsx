import { Island } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"
import Plain from "../components/Plain.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Outside() {
  return <Island component={Plain} />
}
