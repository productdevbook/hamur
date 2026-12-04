import { existsSync, statSync } from "node:fs"
import { isAbsolute, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { DiagnosticError } from "hamur/kit"
import type { StandardSchemaV1 } from "hamur/server"

const COMPONENT = Symbol.for("hamur.content.fromComponent")
const SCRIPTS = [".ts", ".tsx", ".js", ".jsx", ".mjs"]
const SFC = [".vue", ".svelte"]

/** The `propsSchema` of a component module `M`, as its Standard Schema. */
export type PropsSchemaOf<M> = M extends { propsSchema: infer S extends StandardSchemaV1 } ? S : StandardSchemaV1

/** The `propsSchema` a component file exports, as a collection's schema; imported when `content.config.ts` loads. */
export function fromComponent<M = unknown>(path: string): PropsSchemaOf<M> {
  if (typeof path !== "string" || path === "")
    throw new DiagnosticError("HAMUR_E5318", "fromComponent: the component path must be a non-empty string")
  return {
    [COMPONENT]: path,
    "~standard": {
      version: 1,
      vendor: "hamur",
      validate() {
        throw new DiagnosticError("HAMUR_E5319", `fromComponent: ${path} is read only through content.config.ts`)
      },
    },
  } as unknown as PropsSchemaOf<M>
}

export const componentPathOf = (schema: unknown): string | undefined =>
  schema !== null && typeof schema === "object"
    ? ((schema as Record<symbol, unknown>)[COMPONENT] as string | undefined)
    : undefined

/** A file, or a `#…` specifier through the app's `package.json` `imports`. */
function fileAt(candidate: string, rootDir: string): string | undefined {
  if (candidate.startsWith("#")) {
    try {
      return Bun.resolveSync(candidate, rootDir)
    } catch {
      return undefined
    }
  }
  return existsSync(candidate) && statSync(candidate).isFile() ? candidate : undefined
}

function fileOf(path: string, rootDir: string): string {
  const base = path.startsWith("#") || isAbsolute(path) ? path : resolve(rootDir, path)
  const sfc = SFC.find((extension) => base.endsWith(extension))
  if (sfc) {
    const props = fileAt(`${base.slice(0, -sfc.length)}.props.ts`, rootDir)
    if (!props)
      throw new DiagnosticError(
        "HAMUR_E5320",
        `fromComponent: ${path} is not importable at build; export propsSchema from ${path.slice(0, -sfc.length)}.props.ts`,
      )
    return props
  }
  const candidates = [
    `${base}.props.ts`,
    `${base}.props.js`,
    base,
    ...SCRIPTS.map((extension) => `${base}${extension}`),
  ]
  for (const candidate of candidates) {
    const found = fileAt(candidate, rootDir)
    if (found) return found
  }
  const sibling = SFC.find((extension) => fileAt(`${base}${extension}`, rootDir))
  if (sibling)
    throw new DiagnosticError(
      "HAMUR_E5320",
      `fromComponent: ${path}${sibling} is not importable at build; export propsSchema from ${path}.props.ts`,
    )
  throw new DiagnosticError("HAMUR_E5321", `fromComponent: ${path} not found`)
}

/** Imports the component (or its `.props.ts` next to a `.vue` or `.svelte` file) and returns its `propsSchema`. */
export async function loadPropsSchema(path: string, rootDir: string): Promise<StandardSchemaV1> {
  const file = fileOf(path, rootDir)
  const loaded = (await import(`${pathToFileURL(file).href}?t=${statSync(file).mtimeMs}`)) as { propsSchema?: unknown }
  const schema = loaded.propsSchema as Partial<StandardSchemaV1> | undefined
  if (typeof schema?.["~standard"]?.validate !== "function")
    throw new DiagnosticError("HAMUR_E5322", `fromComponent: ${path} exports no propsSchema`)
  return schema as StandardSchemaV1
}
