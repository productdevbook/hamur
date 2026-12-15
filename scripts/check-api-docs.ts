import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { FIRST_PARTY_ADAPTERS, UNPUBLISHED_ADAPTERS } from "../packages/hamur/src/adapter/load.ts"
import { exitOnRootProblems, rootProblems } from "./lib/roots.ts"
import { isUiFolder, relativePath } from "./lib/source.ts"
import { jsxOf, mask } from "../packages/hamur/src/build/source-scan.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

export interface EntryPoint {
  name: string
  indexes: string[]
  page: string
}

const API_DIR = "apps/web/content/14-api-reference"

export const adapterDir = (name: string): string => `adapter-${name}`

const ADAPTERS = FIRST_PARTY_ADAPTERS.filter((name) => !UNPUBLISHED_ADAPTERS.includes(name))

const ADAPTER_DIRS: ReadonlySet<string> = new Set(ADAPTERS.map(adapterDir))

/** A missing docs root or page, or a `FIRST_PARTY_ADAPTERS` entry without its folder, fails the check instead of passing on nothing. */
export function missingRoots(root: string): string[] {
  return rootProblems("check-api-docs.ts", root, [
    [API_DIR, "*.md"],
    `${API_DIR}/adapters.md`,
    ...ADAPTERS.map((name) => `packages/${adapterDir(name)}/src/index.ts`),
  ])
}

export function entryPoints(root: string): EntryPoint[] {
  return [
    { name: "hamur", indexes: ["packages/hamur/src/index.ts"], page: `${API_DIR}/hamur.md` },
    { name: "hamur/app", indexes: ["packages/hamur/src/app/index.ts"], page: `${API_DIR}/app.md` },
    { name: "hamur/server-only", indexes: [], page: `${API_DIR}/app.md` },
    { name: "hamur/client-only", indexes: [], page: `${API_DIR}/app.md` },
    { name: "hamur/transitions.css", indexes: [], page: `${API_DIR}/app.md` },
    { name: "hamur/server", indexes: ["packages/hamur/src/server/index.ts"], page: `${API_DIR}/server.md` },
    { name: "hamur/server/http", indexes: ["packages/hamur/src/server/http/index.ts"], page: `${API_DIR}/server.md` },
    { name: "hamur/server/internal", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/auth/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/db/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/content/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/fonts/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/i18n/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/image/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/og-image/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/pwa/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/scripts/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/test-utils/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/icon/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/mail/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/notifications/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/seo/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/server/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/adapter-angular/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/adapter-html/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/adapter-preact/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/adapter-qwik/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/adapter-react/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/adapter-solid/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/adapter-svelte/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/diagnostics/adapter-vue/*", indexes: [], page: `${API_DIR}/server.md` },
    { name: "hamur/pipeline", indexes: ["packages/hamur/src/pipeline/index.ts"], page: `${API_DIR}/server.md` },
    { name: "hamur/kit", indexes: ["packages/hamur/src/kit/index.ts"], page: `${API_DIR}/kit.md` },
    { name: "hamur/storage", indexes: ["packages/hamur/src/storage/index.ts"], page: `${API_DIR}/hamur.md` },
    { name: "hamur/markdown", indexes: ["packages/hamur/src/markdown/index.ts"], page: `${API_DIR}/markdown.md` },
    {
      name: "hamur/markdown/highlight",
      indexes: ["packages/hamur/src/markdown/highlight/index.ts"],
      page: `${API_DIR}/markdown.md`,
    },
    { name: "hamur/adapter", indexes: ["packages/hamur/src/adapter/index.ts"], page: `${API_DIR}/adapter.md` },
    { name: "hamur/adapter/dev", indexes: ["packages/hamur/src/adapter/dev.ts"], page: `${API_DIR}/adapter.md` },
    { name: "hamur/adapter/build", indexes: ["packages/hamur/src/adapter/build.ts"], page: `${API_DIR}/adapter.md` },
    {
      name: "hamur/adapter/server-html",
      indexes: ["packages/hamur/src/app/server-html.ts"],
      page: `${API_DIR}/adapter.md`,
    },
    { name: "hamur/test", indexes: ["packages/hamur/src/test/index.ts"], page: `${API_DIR}/test.md` },
    { name: "hamur/test/preload", indexes: [], page: `${API_DIR}/test.md` },
    { name: "hamur/test/internal", indexes: [], page: `${API_DIR}/test.md` },
    {
      name: "@hamur/adapter-*",
      indexes: ADAPTERS.map((name) => `packages/${adapterDir(name)}/src/index.ts`),
      page: `${API_DIR}/adapters.md`,
    },
    ...moduleEntryPoints(root),
  ]
}

/** Every package under `packages/` other than `hamur` and the adapters is a module: one page `<dir>.md` holds all its entries. */
function moduleEntryPoints(root: string): EntryPoint[] {
  const base = join(root, "packages")
  if (!existsSync(base)) return []
  const entries: EntryPoint[] = []
  for (const dir of readdirSync(base).sort()) {
    if (dir === "hamur" || ADAPTER_DIRS.has(dir) || isUiFolder(join(base, dir))) continue
    const manifest = join(base, dir, "package.json")
    if (!existsSync(manifest)) continue
    const { name, exports: exportsMap } = JSON.parse(readFileSync(manifest, "utf8")) as {
      name?: string
      exports?: Record<string, unknown>
    }
    if (!name) continue
    const page = `${API_DIR}/${dir}.md`
    for (const key of Object.keys(exportsMap ?? {})) {
      if (key === "./package.json") continue
      entries.push({
        name: `${name}${key === "." ? "" : key.slice(1)}`,
        indexes: key === "." ? [`packages/${dir}/src/index.ts`] : [],
        page,
      })
    }
  }
  return entries
}

const NAMED = /\bexport\s+(?:type\s+)?\{([^}]*)\}/g
const DECLARED =
  /\bexport\s+(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:function\*?|class|const|let|var|interface|type|enum)\s+([\w$]+)/g
const STAR = /\bexport\s+\*/

/** Reads the `export` statements of one index file; the file is not imported, so `.svelte` and `.vue` re-exports work. */
export function exportNames(text: string, jsx: boolean): string[] {
  const masked = mask(text, { jsx, keepStrings: true })
  if (STAR.test(masked)) throw new Error("`export *` cannot be listed from the source; name the exports")
  const names = new Set<string>()
  for (const match of masked.matchAll(NAMED)) {
    for (const part of match[1]!.split(",")) {
      const item = part.trim().replace(/^type\s+/, "")
      if (!item) continue
      names.add(
        item
          .split(/\s+as\s+/)
          .pop()!
          .trim(),
      )
    }
  }
  for (const match of masked.matchAll(DECLARED)) names.add(match[1]!)
  return [...names].sort()
}

/** Every identifier written in backticks in a heading of level 2 to 4. */
export function documentedNames(markdown: string): Set<string> {
  const names = new Set<string>()
  for (const line of markdown.split("\n")) {
    if (!/^#{2,4}\s/.test(line)) continue
    for (const match of line.matchAll(/`([^`]+)`/g)) {
      const name = /^[\w$]+/.exec(match[1]!)?.[0]
      if (name) names.add(name)
    }
  }
  return names
}

/** Every backticked text of a heading of level 1 to 4, whole: `hamur/kit`, `@hamur/adapter-<library>/adapter`. */
export function headingSpecifiers(markdown: string): Set<string> {
  const names = new Set<string>()
  for (const line of markdown.split("\n")) {
    if (!/^#{1,4}\s/.test(line)) continue
    for (const match of line.matchAll(/`([^`]+)`/g)) names.add(match[1]!)
  }
  return names
}

/** One violation per `exports` key of a package under `packages/` whose specifier has no heading on its docs page. */
function checkExports(root: string): Violation[] {
  const packages = join(root, "packages")
  if (!existsSync(packages)) return []
  const violations: Violation[] = []
  const seen = new Set<string>()
  for (const dir of readdirSync(packages).sort()) {
    if (isUiFolder(join(packages, dir))) continue
    const manifest = join(packages, dir, "package.json")
    if (!existsSync(manifest)) continue
    const { name, exports: exportsMap } = JSON.parse(readFileSync(manifest, "utf8")) as {
      name?: string
      exports?: Record<string, unknown>
    }
    if (!exportsMap) continue
    const adapter = ADAPTER_DIRS.has(dir)
    const base = adapter ? "@hamur/adapter-<library>" : (name ?? "hamur")
    for (const [key, value] of Object.entries(exportsMap)) {
      if (key === "./package.json" || value === null) continue
      const specifier = `${base}${key === "." ? "" : key.slice(1)}`
      if (seen.has(specifier)) continue
      seen.add(specifier)
      const target = adapter
        ? `${API_DIR}/adapters.md`
        : entryPoints(root).find((entry) => entry.name === specifier)?.page
      const file = relativePath(root, manifest)
      if (!target) {
        violations.push({
          file,
          line: 1,
          detail: `exports "${key}" of ${dir} has no docs page: add "${specifier}" to entryPoints in scripts/check-api-docs.ts`,
        })
        continue
      }
      const pagePath = join(root, target)
      const headings = existsSync(pagePath) ? headingSpecifiers(readFileSync(pagePath, "utf8")) : new Set<string>()
      if (!headings.has(specifier))
        violations.push({
          file,
          line: 1,
          detail: `exports "${key}" of ${dir} has no heading naming \`${specifier}\` in ${target}`,
        })
    }
  }
  return violations
}

export function checkApiDocs(root: string): Violation[] {
  const violations: Violation[] = checkExports(root)
  for (const entry of entryPoints(root)) {
    const pagePath = join(root, entry.page)
    if (!existsSync(pagePath)) {
      violations.push({ file: entry.page, line: 1, detail: `no docs page for ${entry.name}` })
      continue
    }
    const documented = documentedNames(readFileSync(pagePath, "utf8"))
    for (const index of entry.indexes) {
      const file = join(root, index)
      if (!existsSync(file)) continue
      for (const name of exportNames(readFileSync(file, "utf8"), jsxOf(file))) {
        if (!documented.has(name)) {
          violations.push({
            file: relativePath(root, file),
            line: 1,
            detail: `${entry.name} exports "${name}" with no section in ${entry.page}`,
          })
        }
      }
    }
  }
  return violations
}

if (import.meta.main) {
  exitOnRootProblems(missingRoots(process.cwd()))
  const violations = checkApiDocs(process.cwd())
  for (const v of violations) console.error(`${v.file}:${v.line} ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
