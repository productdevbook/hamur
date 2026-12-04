import { readFileSync } from "node:fs"
import { collectionCandidates, locateCollection } from "./locate.ts"
import { NAME_PATTERN } from "./name.ts"
import { addServerCollection } from "./runtime/icons.ts"
import type { IconifyJSON } from "./types.ts"

/** Reads the installed collections into the registry a server render reads, as the server plugin does at start. */
export function loadIconCollections(prefixes: string[]): void {
  const rootDir = process.cwd()
  for (const prefix of prefixes) {
    if (!NAME_PATTERN.test(prefix)) throw new Error(`loadIconCollections: "${prefix}" is not a collection prefix`)
    const file = locateCollection(rootDir, prefix, true)
    if (!file) {
      const looked = collectionCandidates(prefix, true)
        .map((candidate) => `node_modules/${candidate}`)
        .join(" or ")
      throw new Error(
        `loadIconCollections: collection "${prefix}" is not installed; looked for ${looked} from ${rootDir} up. Add @iconify-json/${prefix} to the app's devDependencies`,
      )
    }
    addServerCollection(prefix, JSON.parse(readFileSync(file, "utf8")) as IconifyJSON)
  }
}
