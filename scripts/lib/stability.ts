/** What 1.0 promises for an entry point: `stable` follows semver, a minor may change an `experimental` one, any release an `internal` one. */
export type Tier = "stable" | "experimental" | "internal"

export interface StabilityManifest {
  name?: string
  exports?: Record<string, unknown>
  /** `stability` holds each entry that is not stable, by its `exports` key. */
  hamur?: { stability?: Record<string, string> }
}

export const isInternalKey = (key: string): boolean => key.split("/").at(-1) === "internal"

export function tierOf(pkg: StabilityManifest, key: string): Tier {
  if (isInternalKey(key)) return "internal"
  return (pkg.hamur?.stability?.[key] as Tier | undefined) ?? "stable"
}

const TAG = /@experimental\s+(experimental\.(?:\w+|\*)(?:,\s*experimental\.(?:\w+|\*))*)/

/** The `experimental.*` keys, as written, that a doc comment tags its declaration with. */
export const experimentalTag = (doc: string): string | undefined => TAG.exec(doc)?.[1]
