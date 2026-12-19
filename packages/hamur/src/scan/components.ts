import { join, relative } from "node:path"
import { NO_IGNORE, type Ignore } from "./ignore.ts"
import { listFiles, ScanError } from "./pages.ts"
import { slashPath } from "../shared/slash-path.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

export interface ComponentEntry {
  name: string
  /** An absolute path. */
  file: string
}

function pascal(segment: string): string {
  return segment
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join("")
}

/** `components/base/Button.tsx` → `BaseButton`; a trailing `index` adds nothing (`base/index.tsx` → `Base`). */
export function componentName(path: string): string {
  const segments = path.split("/")
  if (segments.length > 1 && segments[segments.length - 1] === "index") segments.pop()
  return segments.map(pascal).join("")
}

/** The name a document gives component `MyCard`: `my-card`. */
export const markdownName = (pascalName: string): string =>
  pascalName.replace(/(?<=[a-z0-9])(?=[A-Z])/g, "-").toLowerCase()

/**
 * The server-only components, `<componentsDir>/**\/<Name>.server.<ext>` with one of `extensions`, named as `componentName` names the
 * path without `.server`; two files with one name are an error naming both from `rootDir`.
 */
export async function scanServerComponents({
  componentsDir,
  extensions,
  rootDir,
  ignore = NO_IGNORE,
}: {
  componentsDir: string
  extensions: string[]
  rootDir: string
  ignore?: Ignore
}): Promise<ComponentEntry[]> {
  const suffixes = [...extensions].sort((a, b) => b.length - a.length).map((ext) => `.server${ext}`)
  const found = new Map<string, ComponentEntry>()
  for (const rel of await listFiles(componentsDir, "", undefined, ignore)) {
    const suffix = suffixes.find((end) => rel.endsWith(end))
    if (!suffix) continue
    const name = componentName(rel.slice(0, -suffix.length))
    if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) continue
    const file = join(componentsDir, rel)
    const existing = found.get(name)
    if (existing)
      throw new ScanError(
        "HAMUR_E1102",
        diagnostic("HAMUR_E1102", {
          name,
          first: slashPath(relative(rootDir, existing.file)),
          second: slashPath(relative(rootDir, file)),
        }),
      )
    found.set(name, { name, file })
  }
  return [...found.values()]
}

/**
 * The client-only components, `<componentsDir>/**\/<Name>.client.<ext>` with one of `extensions`, named as `componentName` names the
 * path without `.client`; a name that two `.client` files, or a `.client` file and one of `serverComponents`, share is an error naming both from `rootDir`.
 */
export async function scanClientComponents({
  componentsDir,
  extensions,
  rootDir,
  serverComponents,
  ignore = NO_IGNORE,
}: {
  componentsDir: string
  extensions: string[]
  rootDir: string
  serverComponents: ComponentEntry[]
  ignore?: Ignore
}): Promise<ComponentEntry[]> {
  const suffixes = [...extensions].sort((a, b) => b.length - a.length).map((ext) => `.client${ext}`)
  const servers = new Map(serverComponents.map((entry) => [entry.name, entry]))
  const clients = new Map<string, ComponentEntry>()
  for (const rel of await listFiles(componentsDir, "", undefined, ignore)) {
    const suffix = suffixes.find((end) => rel.endsWith(end))
    if (!suffix) continue
    const name = componentName(rel.slice(0, -suffix.length))
    if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) continue
    const file = join(componentsDir, rel)
    const existing = clients.get(name)
    if (existing)
      throw new ScanError(
        "HAMUR_E1103",
        diagnostic("HAMUR_E1103", {
          name,
          first: slashPath(relative(rootDir, existing.file)),
          second: slashPath(relative(rootDir, file)),
        }),
      )
    const server = servers.get(name)
    if (server)
      throw new ScanError(
        "HAMUR_E1103",
        diagnostic("HAMUR_E1103", {
          name,
          first: slashPath(relative(rootDir, file)),
          second: slashPath(relative(rootDir, server.file)),
        }),
      )
    clients.set(name, { name, file })
  }
  return [...clients.values()]
}

// The seal purpose `hamur-island:<Name>` holds at most 128 characters.
const MAX_ISLAND_NAME = 115

/**
 * The server islands, `<islandsDir>/**` with one of `extensions`, named as `componentName` names the path; any such file without
 * `islands` (`enabled`) and two files with one name are errors naming the files from `rootDir`.
 */
export async function scanServerIslands({
  islandsDir,
  extensions,
  rootDir,
  enabled,
  ignore = NO_IGNORE,
}: {
  islandsDir: string
  extensions: string[]
  rootDir: string
  enabled: boolean
  ignore?: Ignore
}): Promise<ComponentEntry[]> {
  const byLength = [...extensions].sort((a, b) => b.length - a.length)
  const found = new Map<string, ComponentEntry>()
  for (const rel of await listFiles(islandsDir, "", undefined, ignore)) {
    const extension = byLength.find((ext) => rel.endsWith(ext))
    if (!extension) continue
    const file = join(islandsDir, rel)
    if (!enabled)
      throw new ScanError("HAMUR_E1104", diagnostic("HAMUR_E1104", { file: slashPath(relative(rootDir, file)) }))
    const name = componentName(rel.slice(0, -extension.length))
    if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) continue
    if (name.length > MAX_ISLAND_NAME)
      throw new ScanError(
        "HAMUR_E1105",
        diagnostic("HAMUR_E1105", { name, length: name.length, limit: MAX_ISLAND_NAME }),
        { at: slashPath(relative(rootDir, file)) },
      )
    const existing = found.get(name)
    if (existing)
      throw new ScanError(
        "HAMUR_E1106",
        diagnostic("HAMUR_E1106", {
          name,
          first: slashPath(relative(rootDir, existing.file)),
          second: slashPath(relative(rootDir, file)),
        }),
      )
    found.set(name, { name, file })
  }
  return [...found.values()]
}

/** The schema beside a component, which `fromComponent` of `@hamur/content` reads. */
const PROPS_FILE = /\.props\.[^./\\]+$/

/** The components under `componentsDir` with one of `extensions` but the `<Name>.props.<ext>` files, by name; two files with one name are an error. */
export async function scanComponents({
  componentsDir,
  extensions,
  ignore = NO_IGNORE,
}: {
  componentsDir: string
  extensions: string[]
  ignore?: Ignore
}): Promise<ComponentEntry[]> {
  const byLength = [...extensions].sort((a, b) => b.length - a.length)
  const found = new Map<string, ComponentEntry>()
  for (const rel of await listFiles(componentsDir, "", undefined, ignore)) {
    const extension = byLength.find((ext) => rel.endsWith(ext))
    if (!extension || PROPS_FILE.test(rel)) continue
    const name = componentName(rel.slice(0, -extension.length))
    if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) continue
    const file = join(componentsDir, rel)
    const existing = found.get(name)
    if (existing)
      throw new ScanError(
        "HAMUR_E1103",
        diagnostic("HAMUR_E1103", {
          name,
          first: slashPath(relative(componentsDir, existing.file)),
          second: `${rel} in ${componentsDir}`,
        }),
      )
    found.set(name, { name, file })
  }
  return [...found.values()]
}
