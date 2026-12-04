import type { HamurContext } from "hamur/kit"
import type { IconifyJSON } from "./types.ts"
import { DiagnosticError } from "hamur/kit"

declare module "hamur" {
  interface HamurHooks {
    /** Once in `modules:done`, with every installed collection by prefix; add a collection or replace one by assigning its prefix. */
    "icon:collections": (collections: Record<string, IconifyJSON>) => void | Promise<void>
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The collections after `icon:collections`; a value that is not Iconify JSON fails the build naming its prefix. */
export async function callCollectionsHook(
  hamur: HamurContext,
  collections: Record<string, IconifyJSON>,
): Promise<Record<string, IconifyJSON>> {
  await hamur.hooks.callHook("icon:collections", collections)
  for (const [prefix, collection] of Object.entries(collections)) {
    if (!isObject(collection) || !isObject(collection.icons))
      throw new DiagnosticError(
        "HAMUR_E5902",
        `icon:collections: collections[${JSON.stringify(prefix)}] must be Iconify JSON, { prefix, icons }`,
      )
  }
  return collections
}
