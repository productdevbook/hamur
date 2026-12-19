import type { Difference } from "../src/server/differences.ts"
import type { EntryDifferences } from "../src/server/admin/history.ts"
import { segment, type AdminApi } from "./api.ts"
import { el } from "./dom.ts"

const CHANGES: Record<Difference["change"], string> = { added: "Added", removed: "Removed", changed: "Changed" }

/** What changed, one item a field or block, with its text before and after. */
export function differenceList(doc: Document, items: readonly Difference[]): HTMLElement {
  if (!items.length) return el(doc, "p", { class: "cms-differences" }, ["No differences."])
  const side = (name: string, tag: "del" | "ins", text: string | undefined) =>
    text === undefined ? [] : [el(doc, "dt", {}, [name]), el(doc, "dd", {}, [el(doc, tag, {}, [text])])]
  return el(
    doc,
    "ul",
    { class: "cms-differences" },
    items.map(({ label, change, before, after }) =>
      el(doc, "li", {}, [
        el(doc, "strong", {}, [label]),
        ` · ${CHANGES[change]}`,
        el(doc, "dl", {}, [...side("Before", "del", before), ...side("After", "ins", after)]),
      ]),
    ),
  )
}

/** The differences of an entry from a version, or its file, to another version or the entry as it is; or why there are none to show. */
export async function differencesBetween(
  doc: Document,
  api: AdminApi,
  { collection, id }: { collection: string; id: string },
  from: string,
  to?: string,
): Promise<HTMLElement> {
  const answer = await api.get<EntryDifferences>(
    `c/${segment(collection)}/${segment(id)}/differences`,
    new URLSearchParams({ from, ...(to === undefined ? {} : { to }) }),
  )
  return answer.ok
    ? differenceList(doc, answer.data.items)
    : el(doc, "p", { class: "cms-notice", role: "status" }, [answer.message])
}
