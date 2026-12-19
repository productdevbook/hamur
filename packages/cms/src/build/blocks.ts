import { existsSync, statSync } from "node:fs"
import { dirname, extname, isAbsolute } from "node:path"
import { pathToFileURL } from "node:url"
import { addTemplate, DiagnosticError, type HamurContext } from "hamur/kit"
import type { StandardSchemaV1 } from "hamur/server"
import { HAMUR_E7127 } from "../diagnostics/HAMUR_E7127.ts"
import type { AdminBlock } from "../server/admin/types.ts"
import { inputSchema } from "./admin.ts"

const hexOf = (text: string): string => new Bun.CryptoHasher("sha256").update(text).digest("hex")

/** A component of `components/content/` that exports a `propsSchema`. */
export interface Block extends AdminBlock {
  /** The file that exports the schema. */
  file: string
  propsSchema: StandardSchemaV1
  /** `sourcesHash` of that file. */
  hash: string
}

/**
 * The names of the props a JSON Schema declares: its `properties`, and those of the branches it may take and of what a local `$ref` names.
 * `children` is the default slot, never a prop. `null` for `{}`, what a schema without a JSON Schema gives.
 */
export function declaredProps(schema: Record<string, unknown>): string[] | null {
  if (!Object.keys(schema).length) return null
  const names = new Set<string>()
  const seen = new Set<unknown>()
  const anchored = (value: unknown, name: string): unknown => {
    if (typeof value !== "object" || value === null) return undefined
    if ((value as Record<string, unknown>).$anchor === name) return value
    for (const child of Object.values(value)) {
      const found = anchored(child, name)
      if (found !== undefined) return found
    }
    return undefined
  }
  const referred = (ref: string): unknown =>
    ref === "#" || ref.startsWith("#/")
      ? ref
          .split("/")
          .slice(1)
          .map((part) => decodeURIComponent(part).replaceAll("~1", "/").replaceAll("~0", "~"))
          .reduce<unknown>((at, part) => (at as Record<string, unknown> | undefined)?.[part], schema)
      : anchored(schema, decodeURIComponent(ref.slice(1)))
  const read = (value: unknown): void => {
    if (typeof value !== "object" || value === null || seen.has(value)) return
    seen.add(value)
    const one = value as Record<string, unknown>
    for (const name of Object.keys(one.properties ?? {})) names.add(name)
    for (const key of ["allOf", "anyOf", "oneOf"]) if (Array.isArray(one[key])) one[key].forEach(read)
    read(one.then)
    read(one.else)
    if (typeof one.$ref === "string" && one.$ref.startsWith("#")) read(referred(one.$ref))
  }
  read(schema)
  names.delete("children")
  return [...names].sort()
}

const COMPONENT = /^ {2}("(?:[^"\\]|\\.)*"): \(\) => import\(("(?:[^"\\]|\\.)*")\),$/gm
const SCRIPT = /\.[cm]?[jt]sx?$/
const PROPS_FILE = /\.props\.[jt]s$/

/** The file with the `propsSchema` of the component `file`: its `<Name>.props.ts`, else a script that exports one itself. */
async function schemaFile(file: string): Promise<string | undefined> {
  const base = file.slice(0, -extname(file).length)
  const beside = [`${base}.props.ts`, `${base}.props.js`].find((path) => existsSync(path))
  if (beside) return beside
  if (!SCRIPT.test(file)) return undefined
  const { exports } = new Bun.Transpiler({ loader: extname(file).endsWith("x") ? "tsx" : "ts" }).scan(
    await Bun.file(file).text(),
  )
  return exports.includes("propsSchema") ? file : undefined
}

/**
 * The components that are blocks, by name, from the list the core writes of the components directory of the app and its layers. The
 * build imports the file with the `propsSchema`, so a `.vue` or `.svelte` component is a block through its `<Name>.props.ts`.
 */
export async function readBlocks(hamur: HamurContext): Promise<Block[]> {
  const listed = await hamur.vfs.source("#hamur/markdown-components", "server")
  const blocks: Block[] = []
  for (const [, name, path] of listed.matchAll(COMPONENT)) {
    const component = JSON.parse(path!) as string
    if (PROPS_FILE.test(component)) continue
    const file = await schemaFile(component)
    if (!file) continue
    const loaded = (await import(`${pathToFileURL(file).href}?t=${statSync(file).mtimeMs}`)) as {
      propsSchema?: unknown
    }
    const propsSchema = loaded.propsSchema as StandardSchemaV1 | undefined
    if (typeof propsSchema?.["~standard"]?.validate !== "function") throw new DiagnosticError(HAMUR_E7127, { file })
    const schema = inputSchema(propsSchema)
    blocks.push({
      name: JSON.parse(name!) as string,
      schema,
      props: declaredProps(schema),
      file,
      propsSchema,
      hash: await sourcesHash(file),
    })
  }
  return blocks.sort((a, b) => (a.name < b.name ? -1 : 1))
}

const PACKAGE = /^.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+(?=[\\/])/

/** The file `specifier` names in `from`; `undefined` for a module of the runtime and for what does not resolve. */
function importedFile(specifier: string, from: string): string | undefined {
  try {
    const file = Bun.resolveSync(specifier, dirname(from))
    return isAbsolute(file) && existsSync(file) ? file : undefined
  } catch {
    return undefined
  }
}

/** The SHA-256 of the script `file` and of all it imports, in hex: each file of the app by its text, a package by its `package.json`. */
export async function sourcesHash(file: string): Promise<string> {
  const hashes = new Map<string, string>()
  const read = async (path: string): Promise<void> => {
    const inPackage = PACKAGE.exec(path)?.[0]
    const source = inPackage === undefined ? path : `${inPackage}/package.json`
    if (hashes.has(source)) return
    const text = existsSync(source) ? await Bun.file(source).text() : ""
    hashes.set(source, hexOf(text))
    if (inPackage !== undefined || !SCRIPT.test(path)) return
    const loader = /\.[cm]?ts$/.test(path) ? "ts" : path.endsWith("tsx") ? "tsx" : "jsx"
    for (const { path: specifier } of new Bun.Transpiler({ loader }).scanImports(text)) {
      const imported = importedFile(specifier, path)
      if (imported !== undefined) await read(imported)
    }
  }
  await read(file)
  return hexOf([...hashes.values()].join())
}

/** What tells the blocks of one build from those of another: the JSON Schema of each and the sources of its `propsSchema`. */
export const fingerprintOf = (blocks: readonly Block[]): string =>
  hexOf(JSON.stringify(blocks.map(({ name, schema, hash }) => [name, schema, hash])))

/** `#hamur/cms/blocks`: the blocks for the admin, the `propsSchema` of each, imported from its file, and their fingerprint. */
export function blocksModule(blocks: readonly Block[], importPath: (file: string) => string): string {
  return [
    ...blocks.map(
      ({ file }, index) => `import { propsSchema as schema${index} } from ${JSON.stringify(importPath(file))};`,
    ),
    `export const blocks = ${JSON.stringify(blocks.map(({ name, schema, props }) => ({ name, schema, props })))};`,
    `export const schemas = {${blocks.map(({ name }, index) => `${JSON.stringify(name)}: schema${index}`).join(", ")}};`,
    `export const blocksFingerprint = ${JSON.stringify(fingerprintOf(blocks))};`,
    "",
  ].join("\n")
}

export function setupBlocks(): void {
  addTemplate({
    filename: "cms/blocks",
    server: true,
    getContents: async (hamur, module) => blocksModule(await readBlocks(hamur), module.importPath),
  })
}
