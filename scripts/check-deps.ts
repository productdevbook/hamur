import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { MIN_BUN } from "../packages/hamur/src/shared/runtimes.ts"
import { jsxOf, mask } from "../packages/hamur/src/build/source-scan.ts"
import {
  lineOf,
  lineOfKey,
  packageDirs,
  packageSourceFiles,
  readPackageJson,
  relativePath,
  sourceFiles,
} from "./lib/source.ts"

export interface Violation {
  file: string
  line: number
  detail: string
}

const IMPORT_PATTERNS = [/\bfrom\s*(["'])( +)\1/g, /\bimport\s*(["'])( +)\1/g, /\bimport\s*\(\s*(["'])( +)\1/g]

/** GraphQL's reference implementation; Cedar's reference engine. Test files only, never a dependency. */
const ORACLE_ONLY = new Set(["graphql", "graphql-yoga", "@cedar-policy/cedar-wasm"])
/** `hamur dev` loads the app's own `wrangler` at run time; no package may declare it. */
const APP_OWNED = new Set(["wrangler"])
/** `@hamur/vite-compat` copies Vite's types by hand and imports none of these, not even in a test. */
const VITE_FAMILY = new Set(["vite", "rollup", "rolldown"])

/** Vite and its plugins belong to `bench/` (the rival under test) and to the `tests/fixtures/vite-compat-*` fixtures, nowhere else. */
const VITE_PLUGINS = [
  /^@vitejs\//,
  /^@rollup\//,
  /^@rolldown\//,
  /(^|\/)vite-plugin-/,
  /(^|\/)rollup-plugin-/,
  /^(unplugin-icons|@unocss\/vite|@mdx-js\/rollup)$/,
]
const PREVIEW_TOOL = "pkg-pr-new"
const VITE_ALLOWED =
  /^(bench|tests\/fixtures\/vite-compat-[^/]+|(?:packages|apps|tests|scripts)\/ui(?:-[^/]+)?(?:\/.*)?)$/
const SKIPPED_DIRS = new Set(["node_modules", ".git", ".output"])

function isViteDependency(name: string): boolean {
  return VITE_FAMILY.has(name) || VITE_PLUGINS.some((pattern) => pattern.test(name))
}

function manifestDirs(dir: string, relativeDir = ""): string[] {
  const found: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && !SKIPPED_DIRS.has(entry.name) && !entry.name.startsWith(".")) {
      found.push(...manifestDirs(`${dir}/${entry.name}`, relativeDir ? `${relativeDir}/${entry.name}` : entry.name))
    } else if (entry.isFile() && entry.name === "package.json") found.push(relativeDir)
  }
  return found.sort()
}

function packageName(specifier: string): string {
  const parts = specifier.split("/")
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!
}

function isAlwaysAllowed(specifier: string): boolean {
  if (specifier.startsWith(".") || specifier.startsWith("/")) return true
  if (specifier.startsWith("#hamur/")) return true
  if (specifier === "bun" || specifier.startsWith("bun:") || specifier.startsWith("node:")) return true
  if (specifier === "hamur" || specifier.startsWith("hamur/")) return true
  return false
}

export function importedSpecifiers(text: string, jsx: boolean): { specifier: string; line: number }[] {
  const masked = mask(text, { jsx })
  const found: { specifier: string; line: number }[] = []
  for (const pattern of IMPORT_PATTERNS) {
    for (const match of masked.matchAll(pattern)) {
      const offset = match.index! + match[0].length - 1 - match[2]!.length
      const specifier = text.slice(offset, offset + match[2]!.length)
      found.push({ specifier, line: lineOf(masked, offset) })
    }
  }
  return found.sort((a, b) => a.line - b.line)
}

/** The keys of a manifest's `field`. */
const namesOf = (manifest: Record<string, unknown> | undefined, field: string): Set<string> =>
  new Set(Object.keys((manifest?.[field] as Record<string, string> | undefined) ?? {}))

/**
 * A package's `admin/`, which its release bundles into the package (`scripts/build-admin.ts`): it may import the package's peers
 * and devDependencies, and its tests the repository's devDependencies too.
 */
function bundledViolations(
  root: string,
  dir: string,
  manifest: Record<string, unknown>,
  peers: ReadonlySet<string>,
): Violation[] {
  const violations: Violation[] = []
  const devs = namesOf(manifest, "devDependencies")
  const repoDevs = namesOf(readPackageJson(root), "devDependencies")
  for (const file of sourceFiles(join(dir, "admin"))) {
    const isTest = file.endsWith(".test.ts")
    for (const { specifier, line } of importedSpecifiers(readFileSync(file, "utf8"), jsxOf(file))) {
      const name = packageName(specifier)
      if (isAlwaysAllowed(specifier) || name === manifest.name || peers.has(name) || devs.has(name)) continue
      if (isTest && repoDevs.has(name)) continue
      violations.push({ file: relativePath(root, file), line, detail: specifier })
    }
  }
  return violations
}

export function checkDeps(root: string): Violation[] {
  const violations: Violation[] = []
  for (const dir of packageDirs(root)) {
    const manifest = readPackageJson(dir)
    if (!manifest) continue
    const manifestPath = relativePath(root, `${dir}/package.json`)
    const dependencies = manifest.dependencies
    if (dependencies && typeof dependencies === "object" && Object.keys(dependencies).length > 0) {
      const text = readFileSync(`${dir}/package.json`, "utf8")
      violations.push({
        file: manifestPath,
        line: lineOfKey(text, "dependencies"),
        detail: `dependencies must be empty (${Object.keys(dependencies).join(", ")})`,
      })
    }
    for (const field of ["dependencies", "peerDependencies"]) {
      const declared = manifest[field]
      if (!declared || typeof declared !== "object") continue
      for (const name of Object.keys(declared)) {
        if (!ORACLE_ONLY.has(name)) continue
        const text = readFileSync(`${dir}/package.json`, "utf8")
        violations.push({
          file: manifestPath,
          line: lineOfKey(text, name),
          detail: `${name} is a test oracle and may not be in ${field}`,
        })
      }
      for (const name of Object.keys(declared)) {
        if (!APP_OWNED.has(name)) continue
        const text = readFileSync(`${dir}/package.json`, "utf8")
        violations.push({
          file: manifestPath,
          line: lineOfKey(text, name),
          detail: `${name} is the app's own and may not be in ${field}`,
        })
      }
    }
    const isCore = manifest.name === "hamur"
    const isViteCompat = manifest.name === "@hamur/vite-compat"
    const peers = new Set(Object.keys((manifest.peerDependencies as Record<string, string> | undefined) ?? {}))
    const ownImports = new Set(Object.keys((manifest.imports as Record<string, unknown> | undefined) ?? {}))
    for (const file of packageSourceFiles(dir)) {
      const text = readFileSync(file, "utf8")
      const isTest = file.endsWith(".test.ts")
      for (const { specifier, line } of importedSpecifiers(text, jsxOf(file))) {
        if (ORACLE_ONLY.has(packageName(specifier))) {
          if (!isTest)
            violations.push({ file: relativePath(root, file), line, detail: `${specifier} (test oracle, tests only)` })
          continue
        }
        if (isViteCompat && VITE_FAMILY.has(packageName(specifier))) {
          violations.push({
            file: relativePath(root, file),
            line,
            detail: `${specifier} (@hamur/vite-compat copies Vite's types by hand)`,
          })
          continue
        }
        if (isAlwaysAllowed(specifier) || ownImports.has(specifier)) continue
        if (packageName(specifier) === manifest.name) continue
        if (!isCore && peers.has(packageName(specifier))) continue
        violations.push({ file: relativePath(root, file), line, detail: specifier })
      }
    }
    violations.push(...bundledViolations(root, dir, manifest, peers))
  }
  for (const fixture of fixtureDirs(root)) {
    const manifest = readPackageJson(fixture)
    if (!manifest) continue
    const text = readFileSync(`${fixture}/package.json`, "utf8")
    for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
      const declared = manifest[field]
      if (!declared || typeof declared !== "object") continue
      for (const name of Object.keys(declared)) {
        if (!ORACLE_ONLY.has(name)) continue
        violations.push({
          file: relativePath(root, `${fixture}/package.json`),
          line: lineOfKey(text, name),
          detail: `${name} is a test oracle and may not be in a fixture (${field})`,
        })
      }
    }
  }
  for (const relativeDir of manifestDirs(root)) {
    const dir = relativeDir ? `${root}/${relativeDir}` : root
    const manifest = readPackageJson(dir)
    if (!manifest) continue
    const text = readFileSync(`${dir}/package.json`, "utf8")
    for (const field of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
      const declared = manifest[field]
      if (!declared || typeof declared !== "object" || !(PREVIEW_TOOL in declared)) continue
      if (!relativeDir && field === "devDependencies") continue
      violations.push({
        file: relativePath(root, `${dir}/package.json`),
        line: lineOfKey(text, PREVIEW_TOOL),
        detail: `${PREVIEW_TOOL} is a CI tool and may only be in the root devDependencies`,
      })
    }
    if (VITE_ALLOWED.test(relativeDir)) continue
    for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
      const declared = manifest[field]
      if (!declared || typeof declared !== "object") continue
      for (const name of Object.keys(declared)) {
        if (!isViteDependency(name)) continue
        violations.push({
          file: relativePath(root, `${dir}/package.json`),
          line: lineOfKey(text, name),
          detail: `${name} is Vite or a Vite plugin and may only be in bench or tests/fixtures/vite-compat-* (${field})`,
        })
      }
    }
  }
  return violations
}

/** Every published package says in `engines.bun` the Bun minimum the runtime table of the releases page names. */
export function checkEngines(root: string): Violation[] {
  const violations: Violation[] = []
  for (const dir of packageDirs(root)) {
    const manifest = readPackageJson(dir)
    if (!manifest) continue
    const engines = (manifest.engines as Record<string, unknown> | undefined)?.bun
    if (engines === `>=${MIN_BUN}`) continue
    const text = readFileSync(`${dir}/package.json`, "utf8")
    violations.push({
      file: relativePath(root, `${dir}/package.json`),
      line: lineOfKey(text, "engines"),
      detail: `engines.bun must be ">=${MIN_BUN}" (MIN_BUN), not ${JSON.stringify(engines)}`,
    })
  }
  return violations
}

function fixtureDirs(root: string): string[] {
  try {
    return readdirSync(`${root}/tests/fixtures`, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `${root}/tests/fixtures/${entry.name}`)
      .sort()
  } catch {
    return []
  }
}

if (import.meta.main) {
  const violations = [...checkDeps(process.cwd()), ...checkEngines(process.cwd())]
  for (const v of violations) console.error(`${v.file}:${v.line} ${v.detail}`)
  if (violations.length > 0) process.exit(1)
}
