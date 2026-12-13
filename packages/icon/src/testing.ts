import { readFileSync } from "node:fs"
import { collectionCandidates, locateCollection } from "./locate.ts"
import { NAME_PATTERN } from "./name.ts"
import { addServerCollection } from "./runtime/icons.ts"
import type { IconifyJSON } from "./types.ts"
import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5908 } from "hamur/diagnostics/icon/HAMUR_E5908"
import { HAMUR_E5909 } from "hamur/diagnostics/icon/HAMUR_E5909"

/** Reads the installed collections into the registry a server render reads, as the server plugin does at start. */
export function loadIconCollections(prefixes: string[]): void {
  const rootDir = process.cwd()
  for (const prefix of prefixes) {
    if (!NAME_PATTERN.test(prefix)) throw new DiagnosticError(HAMUR_E5908, { prefix })
    const file = locateCollection(rootDir, prefix, true)
    if (!file) {
      const looked = collectionCandidates(prefix, true)
        .map((candidate) => `node_modules/${candidate}`)
        .join(" or ")
      throw new DiagnosticError(HAMUR_E5909, { prefix, looked, rootDir })
    }
    addServerCollection(prefix, JSON.parse(readFileSync(file, "utf8")) as IconifyJSON)
  }
}
