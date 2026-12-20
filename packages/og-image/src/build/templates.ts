import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { basename, dirname, extname, join, relative, sep } from "node:path"
import { TEMPLATE_NAME, type ResolvedOgImageOptions } from "../options.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E6102 } from "../diagnostics/HAMUR_E6102.ts"
import { HAMUR_E6103 } from "../diagnostics/HAMUR_E6103.ts"
import { HAMUR_E6104 } from "../diagnostics/HAMUR_E6104.ts"
import { HAMUR_E6105 } from "../diagnostics/HAMUR_E6105.ts"

/** What `#hamur/og-image/config` holds; the plugin and the door read it, and it carries no secret. */
export interface OgImageRuntime {
  template: string
  width: number
  height: number
  prerender: boolean
  /** `ogImage.runtime` is set: run-time renders write signed URLs. */
  runtime: boolean
  /** `<ext>` of a run-time URL: `png` where a run-time rasteriser serves the preset. */
  runtimeExt: "png" | "svg"
  baseURL: string
  /** `ogImage.fonts` and `ogImage.emoji`, part of a prerendered image's file name. */
  fonts: string[]
  emoji: "noto" | false
  names: string[]
  /** The names of the templates that are components of the app's library; the others are `.ts` templates. */
  components: string[]
  /** Template name → its template version. */
  versions: Record<string, string>
  /** Route name → the `opengraph-image` file that applies to it, from the root. */
  files: Record<string, string>
}

export interface OgTemplateFile {
  name: string
  file: string
  version: string
  kind: "html" | "component"
}

export const DEFAULT_TEMPLATE = join(import.meta.dir, "../templates/Default.ts")

const scanners: Record<string, Bun.Transpiler> = {
  ".ts": new Bun.Transpiler({ loader: "ts" }),
  ".tsx": new Bun.Transpiler({ loader: "tsx" }),
  ".jsx": new Bun.Transpiler({ loader: "jsx" }),
}
const RELATIVE_IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.{1,2}\/[^"']+)\1/g
const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|vue|svelte)$/

const shown = (rootDir: string, file: string): string => relative(rootDir, file).split(sep).join("/")

/** The first 8 hex of SHA-256 of the file's bytes, `ogImage.fonts` and `ogImage.emoji`. */
export function templateVersion(
  bytes: Uint8Array,
  options: Pick<ResolvedOgImageOptions, "fonts" | "emoji">,
  imported: Uint8Array[] = [],
): string {
  const hash = createHash("sha256").update(bytes)
  for (const file of imported) hash.update("\0").update(file)
  return hash
    .update(`\0${JSON.stringify([options.fonts, options.emoji])}`)
    .digest("hex")
    .slice(0, 8)
}

/** The files a component template imports by a relative path, transitively and by path order, outside `node_modules`: a change in a child component changes the image too. */
function importedFiles(file: string, found = new Map<string, Uint8Array>()): Uint8Array[] {
  for (const match of readFileSync(file, "utf8").matchAll(RELATIVE_IMPORT)) {
    let resolved: string
    try {
      resolved = Bun.resolveSync(match[2]!, dirname(file))
    } catch {
      continue
    }
    if (resolved.includes(`${sep}node_modules${sep}`) || found.has(resolved)) continue
    found.set(resolved, readFileSync(resolved))
    if (SOURCE_FILE.test(resolved)) importedFiles(resolved, found)
  }
  return [...found].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, bytes]) => bytes)
}

const NOT_TEMPLATE = /\.(?:test|spec)\.[^.]+$|\.d\.ts$/

/** One folder's templates by name, `.ts` and components; the file is read, not run. */
function scanFolder(
  rootDir: string,
  dir: string,
  options: ResolvedOgImageOptions,
  componentExts: string[],
): OgTemplateFile[] {
  let names: string[]
  try {
    names = readdirSync(dir).sort()
  } catch {
    return []
  }
  const found = new Map<string, { template: OgTemplateFile; shown: string }>()
  for (const entry of names) {
    const file = join(dir, entry)
    const ext = extname(entry)
    if ((ext !== ".ts" && !componentExts.includes(ext)) || NOT_TEMPLATE.test(entry) || !statSync(file).isFile())
      continue
    const name = basename(entry, ext)
    const path = shown(rootDir, file)
    if (!TEMPLATE_NAME.test(name)) throw new DiagnosticError(HAMUR_E6102, { path })
    const earlier = found.get(name)
    if (earlier) throw new DiagnosticError(HAMUR_E6103, { name, earlier: earlier.shown, path })
    const bytes = readFileSync(file)
    const kind = ext === ".ts" ? "html" : "component"
    const scanner = scanners[ext]
    if (scanner && !scanner.scan(bytes).exports.includes("default")) {
      throw new DiagnosticError(HAMUR_E6104, {
        path,
        what: kind === "html" ? "default defineOgTemplate(…)" : "a default component",
      })
    }
    found.set(name, {
      shown: path,
      template: {
        name,
        file,
        kind,
        version: templateVersion(bytes, options, kind === "component" ? importedFiles(file) : []),
      },
    })
  }
  return [...found.values()].map(({ template }) => template)
}

/** The templates of the app's `app/og/`, then each layer's in order, then the package's `Default`; the first of a name wins. `componentExts` are the adapter's file extensions that are not `.ts`. */
export function scanTemplates(
  rootDir: string,
  srcDirs: string[],
  options: ResolvedOgImageOptions,
  componentExts: string[] = [],
): OgTemplateFile[] {
  const byName = new Map<string, OgTemplateFile>()
  for (const srcDir of srcDirs) {
    for (const template of scanFolder(rootDir, join(srcDir, "og"), options, componentExts))
      if (!byName.has(template.name)) byName.set(template.name, template)
  }
  if (!byName.has("Default"))
    byName.set("Default", {
      name: "Default",
      file: DEFAULT_TEMPLATE,
      kind: "html",
      version: templateVersion(readFileSync(DEFAULT_TEMPLATE), options),
    })
  return [...byName.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
}

/** The build error of an `ogImage.template` no folder has. */
export function checkDefaultTemplate(options: ResolvedOgImageOptions, templates: OgTemplateFile[]): void {
  if (templates.some((template) => template.name === options.template)) return
  throw new DiagnosticError(HAMUR_E6105, {
    options: JSON.stringify(options.template),
    templates: templates.map((template) => template.name).join(", "),
  })
}

/** `#hamur/og-image/templates`: per name, a lazy import of the server build. */
export function templatesModule(templates: OgTemplateFile[]): string {
  const entries = templates.map(
    (template) => `  ${JSON.stringify(template.name)}: () => import(${JSON.stringify(template.file)}),`,
  )
  return `export default {\n${entries.join("\n")}\n};\n`
}

/** `#hamur/og-image/adapter`: the `renderComponent` of the adapter's server entry, imported only when an app has a component template. */
export function adapterModule(serverEntry: string | undefined): string {
  return serverEntry === undefined
    ? "export default undefined;\n"
    : `import { renderComponent } from ${JSON.stringify(serverEntry)};\nexport default renderComponent;\n`
}

const IMAGE_NAMES = ["opengraph-image.gif", "opengraph-image.jpeg", "opengraph-image.jpg", "opengraph-image.png"]

export interface RouteFile {
  name: string
  file: string
  children?: RouteFile[]
}

/** The nearest `opengraph-image` file of each route's page below `pagesDirs`, else of `srcDir`, from the root. */
export function routeImageFiles(
  rootDir: string,
  srcDir: string,
  pagesDirs: string[],
  routes: RouteFile[],
): Record<string, string> {
  const inFolder = (dir: string): string | undefined => {
    for (const name of IMAGE_NAMES) if (existsSync(join(dir, name))) return join(dir, name)
    return undefined
  }
  const files: Record<string, string> = {}
  const visit = (route: RouteFile) => {
    let found: string | undefined
    for (const pagesDir of pagesDirs) {
      const path = relative(pagesDir, route.file)
      if (path === "" || path.startsWith("..") || path.startsWith(sep)) continue
      const segments = path.slice(0, path.length - extname(path).length).split(sep)
      if (segments.at(-1) === "index") segments.pop()
      for (let length = segments.length; length >= 0 && !found; length--)
        found = inFolder(join(pagesDir, ...segments.slice(0, length)))
      break
    }
    found ??= inFolder(srcDir)
    if (found) files[route.name] = shown(rootDir, found)
    for (const child of route.children ?? []) visit(child)
  }
  for (const route of routes) visit(route)
  return files
}

/** `.hamur/types/og-image.d.ts`, each template's props in `OgTemplates`; `Default` keeps the package's declaration, which a merge cannot retype. */
export function templateTypes(templates: OgTemplateFile[], typesDir: string): string {
  const entries = templates
    .filter((template) => template.name !== "Default")
    .map((template) => {
      const path = relative(typesDir, template.file).split(sep).join("/")
      const props = template.kind === "component" ? "OgComponentProps" : "OgTemplateProps"
      return `    ${template.name}: ${props}<typeof import(${JSON.stringify(path.startsWith(".") ? path : `./${path}`)}).default>;`
    })
  const used = ["OgComponentProps", "OgTemplateProps"].filter((name) =>
    entries.some((entry) => entry.includes(`${name}<`)),
  )
  return [
    `import type { ${used.join(", ")} } from "@hamur/og-image/template";`,
    "",
    `declare module "@hamur/og-image/template" {`,
    "  interface OgTemplates {",
    ...entries,
    "  }",
    "}",
    "",
  ].join("\n")
}
