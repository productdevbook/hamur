import { FIRST_PARTY_MODULES } from "../cli/modules.ts"
import { importName } from "./imports.ts"

/** A first-party module as the config key of its options and the name an import of its package binds. */
export interface FirstPartyKey {
  key: string
  package: string
  bind: string
}

const BY_KEY = new Map<string, FirstPartyKey>()
const BY_PACKAGE = new Map<string, FirstPartyKey>()

for (const item of FIRST_PARTY_MODULES) {
  const bind = importName(item.name)
  const row = { key: item.name === "css" ? "cssCompilers" : bind, package: item.package, bind }
  BY_KEY.set(row.key, row)
  BY_PACKAGE.set(row.package, row)
}

/** The first-party module whose options a config of before 0.3.0 held under `key`. */
export const firstPartyOfKey = (key: string): FirstPartyKey | undefined => BY_KEY.get(key)

/** The key a first-party package's options were held under. */
export const firstPartyKey = (specifier: string): string | undefined => BY_PACKAGE.get(specifier)?.key
