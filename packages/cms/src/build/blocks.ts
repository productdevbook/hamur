import { existsSync, statSync } from "node:fs"
import { extname } from "node:path"
import { pathToFileURL } from "node:url"
import { addTemplate, DiagnosticError, type HamurContext } from "hamur/kit"
import type { StandardSchemaV1 } from "hamur/server"
import { HAMUR_E7125 } from "../diagnostics/HAMUR_E7125.ts"
import type { AdminBlock } from "../server/admin/types.ts"
import { inputSchema } from "./admin.ts"

/** A component of `components/content/` that exports a `propsSchema`. */
export interface Block extends AdminBlock {
  /** The file that exports the schema. */
  file: string
  propsSchema: StandardSchemaV1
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
    if (typeof propsSchema?.["~standard"]?.validate !== "function") throw new DiagnosticError(HAMUR_E7125, { file })
    blocks.push({ name: JSON.parse(name!) as string, schema: inputSchema(propsSchema), file, propsSchema })
  }
  return blocks.sort((a, b) => (a.name < b.name ? -1 : 1))
}

/** `#hamur/cms/blocks`: the blocks for the admin, and the `propsSchema` of each, imported from its file. */
export function blocksModule(blocks: readonly Block[], importPath: (file: string) => string): string {
  return [
    ...blocks.map(
      ({ file }, index) => `import { propsSchema as schema${index} } from ${JSON.stringify(importPath(file))};`,
    ),
    `export const blocks = ${JSON.stringify(blocks.map(({ name, schema }) => ({ name, schema })))};`,
    `export const schemas = {${blocks.map(({ name }, index) => `${JSON.stringify(name)}: schema${index}`).join(", ")}};`,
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
