import { posix, relative, sep } from "node:path"
import { addTemplate, addTypeTemplate, diagnostic, useLogger, type HamurContext } from "hamur/kit"
import type { StandardJSONSchemaV1 } from "hamur/server"
import type {
  CollectionDefinition,
  CollectionSource,
  ContentConfig,
  LoadedContentConfig,
  SourceOptions,
} from "../types.ts"

const SCHEMAS = "content/schemas"

const posixOf = (path: string): string => path.split(sep).join("/")

/** `.hamur/types/content.d.ts`, one `HamurContentCollections` entry per collection and one `HamurLiveCollections` entry per live collection, typed from the config file's own types. */
export function contentTypes(config: ContentConfig, configImport: string, live: readonly string[] = []): string {
  const entries = Object.keys(config.collections).map(
    (name) => `    ${name}: CollectionItemOf<(typeof config)["collections"][${JSON.stringify(name)}]>;`,
  )
  const liveEntries = live.length
    ? [
        "  interface HamurLiveCollections {",
        ...live.map((name) => `    ${name}: (typeof config)["collections"][${JSON.stringify(name)}];`),
        "  }",
      ]
    : []
  return [
    `import type { CollectionItemOf } from "@hamur/content";`,
    `import type config from ${JSON.stringify(configImport)};`,
    "",
    `declare module "@hamur/content" {`,
    "  interface HamurContentCollections {",
    ...entries,
    "  }",
    ...liveEntries,
    "}",
    "",
  ].join("\n")
}

/** The globs of a collection's sources from the root, as an editor matches a file: `content/<cwd>/<include>`. */
export function sourceGlobs(source: CollectionSource | undefined): string[] {
  if (source === undefined) return []
  return (Array.isArray(source) ? source : [source]).flatMap((entry) => {
    if (typeof entry !== "string" && entry.repository !== undefined) return []
    const { include, cwd = "" } = (typeof entry === "string" ? { include: entry } : entry) as SourceOptions
    return [posix.join("content", cwd, include)]
  })
}

export interface SchemaFiles {
  /** The schema files below the build directory, by collection. */
  files: Record<string, string>
  /** Each schema file from the root, with the globs it validates (the shape of `yaml.schemas`). */
  map: Record<string, string[]>
}

/** The JSON Schema of each collection whose schema implements Standard JSON Schema: what an author writes, so the schema's input. */
export function schemaFiles(config: ContentConfig, buildFolder: string, warn: (message: string) => void): SchemaFiles {
  const files: Record<string, string> = {}
  const map: Record<string, string[]> = {}
  for (const [name, collection] of Object.entries(config.collections as Record<string, CollectionDefinition>)) {
    if (collection.schema === undefined) continue
    const converter = (collection.schema as unknown as Partial<StandardJSONSchemaV1>)["~standard"]?.jsonSchema
    if (typeof converter?.input !== "function") {
      warn(diagnostic("HAMUR_W5369", diagnostic("HAMUR_W5369", { name, reason: "" })))
      continue
    }
    let schema: Record<string, unknown>
    try {
      schema = converter.input({ target: "draft-2020-12" })
    } catch (error) {
      warn(
        diagnostic(
          "HAMUR_W5369",
          diagnostic("HAMUR_W5369", {
            name,
            reason: ` (${error instanceof Error ? error.message : String(error)})`,
          }),
        ),
      )
      continue
    }
    files[name] = `${JSON.stringify(schema, null, 2)}\n`
    const globs = sourceGlobs(collection.source)
    if (globs.length) map[posix.join(buildFolder, SCHEMAS, `${name}.schema.json`)] = globs
  }
  return { files, map }
}

/** The item types and the editor schemas. */
export function setupTypes(config: LoadedContentConfig, hamur: HamurContext): void {
  const { rootDir, buildDir } = hamur.options
  const configImport = posixOf(relative(`${buildDir}${sep}types`, `${rootDir}${sep}content.config.ts`))
  addTypeTemplate({
    filename: "content.d.ts",
    getContents: () =>
      contentTypes(config, configImport.startsWith(".") ? configImport : `./${configImport}`, Object.keys(config.live)),
  })
  const logger = useLogger("content")
  const { files, map } = schemaFiles(config, posixOf(relative(rootDir, buildDir)), (message) => logger.warn(message))
  for (const [name, text] of Object.entries(files))
    addTemplate({ filename: `${SCHEMAS}/${name}.schema.json`, write: true, getContents: () => text })
  if (Object.keys(files).length)
    addTemplate({
      filename: "content/schemas.json",
      write: true,
      getContents: () => `${JSON.stringify(map, null, 2)}\n`,
    })
}
