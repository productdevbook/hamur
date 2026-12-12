import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { FIRST_PARTY_ADAPTERS, UNPUBLISHED_ADAPTERS } from "../packages/hamur/src/adapter/load.ts"
import { exportNames } from "./check-api-docs.ts"
import { exitOnRootProblems, rootProblems } from "./lib/roots.ts"
import { jsxOf } from "../packages/hamur/src/build/source-scan.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

export const MANIFEST = "scripts/adapter-exports.json"

interface Exception {
  names: string[]
  reason: string
}

interface AdapterEntry {
  /** A prefix the adapter writes differently: `{ "use": "inject" }` means `useRoute` is exported as `injectRoute`. */
  rename?: Record<string, string>
  exceptions?: Exception[]
}

export interface Manifest {
  names: string[]
  adapters?: Record<string, AdapterEntry>
}

const PUBLISHED = FIRST_PARTY_ADAPTERS.filter((name) => !UNPUBLISHED_ADAPTERS.includes(name))

const indexOf = (root: string, adapter: string): string | undefined =>
  ["index.ts", "index.tsx"].map((name) => join(root, "packages", `adapter-${adapter}`, "src", name)).find(existsSync)

export const missingRoots = (root: string): string[] =>
  rootProblems("check-adapter-exports.ts", root, [MANIFEST, ...PUBLISHED.map((name) => `packages/adapter-${name}/src`)])

function lineOfName(text: string, name: string): number {
  const index = text.indexOf(JSON.stringify(name))
  return index === -1 ? 1 : text.slice(0, index).split("\n").length
}

function expected(name: string, rename: Record<string, string>): string {
  for (const [from, to] of Object.entries(rename)) if (name.startsWith(from)) return to + name.slice(from.length)
  return name
}

/** The export names of each published adapter's index against the manifest: a name the adapter lacks is an error unless the manifest lists the exception and its reason. */
export function checkAdapterExports(root: string, adapters: readonly string[] = PUBLISHED): Violation[] {
  const text = readFileSync(join(root, MANIFEST), "utf8")
  const violations: Violation[] = []
  const fail = (name: string, detail: string) =>
    violations.push({ file: MANIFEST, line: lineOfName(text, name), detail })
  const manifest = JSON.parse(text) as Manifest
  const listed = new Set(manifest.names)
  for (const key of Object.keys(manifest.adapters ?? {}))
    if (!adapters.includes(key)) fail(key, `${MANIFEST} lists adapter "${key}", which is not a published adapter`)
  for (const adapter of adapters) {
    const label = `adapter-${adapter}`
    const entry = manifest.adapters?.[adapter] ?? {}
    const rename = entry.rename ?? {}
    const index = indexOf(root, adapter)
    if (!index) {
      fail(adapter, `${label} has no src/index.ts`)
      continue
    }
    const exported = new Set(exportNames(readFileSync(index, "utf8"), jsxOf(index)))
    const excepted = new Map<string, string>()
    for (const { names, reason } of entry.exceptions ?? []) {
      if (!reason?.trim()) fail(names[0] ?? adapter, `${label}: an exception in ${MANIFEST} has no reason`)
      for (const name of names) excepted.set(name, reason)
    }
    for (const name of manifest.names) {
      const shown = expected(name, rename)
      const present = exported.has(shown)
      if (!present && !excepted.has(name))
        fail(name, `${label}: ${shown} is missing; add it or list the exception in ${MANIFEST}`)
      if (present && excepted.has(name))
        fail(name, `${label}: ${shown} is exported; remove its exception from ${MANIFEST}`)
    }
    for (const name of excepted.keys())
      if (!listed.has(name)) fail(name, `${label}: the exception ${name} is not in the names of ${MANIFEST}`)
  }
  return violations
}

if (import.meta.main) {
  exitOnRootProblems(missingRoots(process.cwd()))
  const violations = checkAdapterExports(process.cwd())
  for (const v of violations) console.error(`${v.file}:${v.line} ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
