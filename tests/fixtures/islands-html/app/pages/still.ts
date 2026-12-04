import type { PageMeta } from "hamur/app"
import { PAGE_TEXT } from "../heavy.ts"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Still(): string {
  return `<h1>${PAGE_TEXT} still</h1>`
}
