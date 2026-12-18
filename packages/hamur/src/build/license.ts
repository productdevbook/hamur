import { readdir, readFile, realpath } from "node:fs/promises"
import { basename, dirname, join, resolve } from "node:path"
import type { HamurContext } from "./context.ts"
import { buildLogger } from "../log/index.ts"
import { pageScriptInputs } from "./query.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

export interface LicensePackage {
  name: string
  version: string
  identifier: string
  text: string
}

const LICENSE_FILE = /^(?:licen[sc]e|copying)/i

/** Where the repository's harness keeps the workspace packages compiled as published; they are the workspace's own files, not third-party. */
const PUBLISHED_CACHE = ["node_modules", ".cache", "hamur-published"]

function isThirdParty(real: string): boolean {
  const parts = real.split(/[\\/]/)
  if (!parts.includes("node_modules")) return false
  return !parts.some((_, at) => PUBLISHED_CACHE.every((part, offset) => parts[at + offset] === part))
}

async function packageJson(file: string): Promise<{ dir: string; json: Record<string, unknown> } | undefined> {
  let dir = dirname(file)
  while (basename(dir) !== "node_modules" && dirname(dir) !== dir) {
    const json = await readFile(join(dir, "package.json"), "utf8").then(
      (text) => JSON.parse(text) as unknown,
      () => undefined,
    )
    if (json && typeof json === "object" && typeof (json as { name?: unknown }).name === "string")
      return { dir, json: json as Record<string, unknown> }
    dir = dirname(dir)
  }
  return undefined
}

function identifierOf(json: Record<string, unknown>): string {
  const license = json.license
  if (typeof license === "string") return license
  if (license && typeof license === "object" && typeof (license as { type?: unknown }).type === "string")
    return (license as { type: string }).type
  return ""
}

async function textOf(dir: string): Promise<string> {
  const files = (await readdir(dir, { withFileTypes: true }).catch(() => []))
    .filter((entry) => entry.isFile() && LICENSE_FILE.test(entry.name))
    .map((entry) => entry.name)
    .sort()
  const texts = await Promise.all(
    files.map((file) =>
      readFile(join(dir, file), "utf8").then(
        (text) => text.trim(),
        () => "",
      ),
    ),
  )
  return texts.filter(Boolean).join("\n\n")
}

/** The packages under `node_modules` that own one of the metafile inputs, sorted by name then version. */
export async function collectLicenses(rootDir: string, inputs: Iterable<string>): Promise<LicensePackage[]> {
  const dirs = new Set<string>()
  for (const input of inputs) {
    // Bun writes metafile inputs relative to the process's cwd, not to the build root.
    for (const dir of new Set([dirname(resolve(input)), dirname(resolve(rootDir, input))])) {
      const real = await realpath(dir).catch(() => undefined)
      if (real && isThirdParty(real)) {
        dirs.add(real)
        break
      }
    }
  }
  const found = new Map<string, Promise<LicensePackage>>()
  const seen = new Set<string>()
  for (const dir of dirs) {
    const owner = await packageJson(join(dir, "x"))
    if (!owner || seen.has(owner.dir)) continue
    seen.add(owner.dir)
    const { json } = owner
    const name = json.name as string
    const version = typeof json.version === "string" ? json.version : ""
    found.set(
      owner.dir,
      textOf(owner.dir).then((text) => ({ name, version, identifier: identifierOf(json), text })),
    )
  }
  const packages = await Promise.all(found.values())
  const unique = new Map(packages.map((entry) => [`${entry.name}@${entry.version}`, entry]))
  return [...unique.values()].sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : a.version < b.version ? -1 : a.version > b.version ? 1 : 0,
  )
}

export function licenseMarkdown(packages: LicensePackage[]): string {
  const parts = ["# Third-party licenses\n"]
  for (const entry of packages) {
    const identifier = entry.identifier ? " (" + entry.identifier + ")" : ""
    parts.push("## " + entry.name + "@" + entry.version + identifier + "\n\n" + entry.text + "\n")
  }
  return parts.join("\n")
}

/** The file the build writes for `build.license`, relative to the output directory, and its text. */
export function licenseFile(packages: LicensePackage[], fileName: string | undefined): { path: string; text: string } {
  if (fileName === undefined) return { path: ".hamur-license.md", text: licenseMarkdown(packages) }
  const text = fileName.endsWith(".json") ? JSON.stringify(packages, null, 2) + "\n" : licenseMarkdown(packages)
  return { path: "public/" + fileName, text }
}

export async function writeLicenses(
  hamur: HamurContext,
  metafiles: Array<Bun.BuildMetafile | undefined>,
): Promise<void> {
  const setting = hamur.options.build.license
  if (!setting) return
  const options = setting === true ? {} : setting
  const inputs = [...metafiles.flatMap((metafile) => Object.keys(metafile?.inputs ?? {})), ...pageScriptInputs(hamur)]
  const packages = await collectLicenses(hamur.options.rootDir, inputs)
  const log = buildLogger("hamur")
  for (const entry of packages)
    if (!entry.text)
      log.warn(diagnostic("HAMUR_W1224", diagnostic("HAMUR_W1224", { name: entry.name, version: entry.version })))
  const file = licenseFile(packages, options.fileName)
  await Bun.write(join(hamur.options.outputDir, file.path), file.text)
}
