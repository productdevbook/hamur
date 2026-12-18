import { usePreviewMode } from "@hamur/adapter-svelte"
import { editAttributes, type EditTarget } from "./edit.ts"

/** `{ "data-hamur-edit": "<collection>/<id>#<field>" }` under preview mode and `{}` otherwise, to spread on the element that renders an entry's `field` (a frontmatter field, or a path such as `body.children[2]`). */
export function editAttrs(entry: EditTarget, field: string): Record<string, string> {
  return usePreviewMode().enabled ? editAttributes(entry, field) : {}
}
