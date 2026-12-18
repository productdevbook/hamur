import type { HamurEvent } from "hamur/server"
import { allowedPaths, appAccessRuleOf, requireFileAccess } from "hamur/server/internal"
import type { ContentEntry, PageEntry } from "../types.ts"
import type { QueryAccess } from "../runtime/query.ts"

const pathOf = (entry: ContentEntry): string | undefined => {
  const { path } = entry as Partial<PageEntry>
  return typeof path === "string" ? path : undefined
}

/** A document of a page collection has the access of its page: what `event` may read of it through the module's own endpoints. */
export const accessFor = (event: HamurEvent): QueryAccess => ({
  async enforce(path) {
    await requireFileAccess(event, path)
  },
  async visible(entries) {
    const allowed = await allowedPaths(event, () => entries.map(pathOf).filter((path) => path !== undefined))
    return (
      allowed &&
      ((entry) => {
        const path = pathOf(entry)
        return path === undefined || allowed(path)
      })
    )
  },
  restricted: () => appAccessRuleOf() !== undefined,
})
