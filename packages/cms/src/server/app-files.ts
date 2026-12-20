/// <reference path="../env.d.ts" />
import { store } from "#hamur/cms/files"
import { appGrant } from "@hamur/content/db"
import type { MixedFiles } from "./mixed-files.ts"

/** The file entries of the collections of `content.config.ts` with `source` and `store: "db"`. */
export const appFiles: MixedFiles = {
  collections: Object.entries(store.collections)
    .filter(([, { mixed }]) => mixed)
    .map(([name]) => name),
  files: (collection) => store.entries(appGrant(collection)),
}
