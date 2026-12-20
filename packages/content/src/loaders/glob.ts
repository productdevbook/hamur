import { join, relative, sep } from "node:path"
import { ContentError } from "../error.ts"
import { DATA_FORMATS, parseDataText } from "./data.ts"
import { setupSources } from "../source.ts"
import type { CollectionSource, ContentLoader, LoaderContext } from "../types.ts"
import { HAMUR_E5347 } from "../diagnostics/HAMUR_E5347.ts"
import { HAMUR_E5348 } from "../diagnostics/HAMUR_E5348.ts"
import { HAMUR_E5350 } from "../diagnostics/HAMUR_E5350.ts"
import { HAMUR_E5355 } from "../diagnostics/HAMUR_E5355.ts"
import { HAMUR_E5356 } from "../diagnostics/HAMUR_E5356.ts"
import { HAMUR_E5357 } from "../diagnostics/HAMUR_E5357.ts"
import { HAMUR_E5370 } from "../diagnostics/HAMUR_E5370.ts"

const FORMATS = new Set<string>(["md", ...DATA_FORMATS])

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

const DIRECTORY_FILES = [".navigation.yml", ".navigation.yaml"]

/** The `.navigation.yml` of each directory above `relativePath`, by directory stem; each file is read once. */
async function directoryData(
  cwd: string,
  relativePath: string,
  cache: Map<string, Promise<Record<string, unknown> | undefined>>,
  rootDir: string,
): Promise<Record<string, Record<string, unknown>> | undefined> {
  const segments = relativePath.split("/").slice(0, -1)
  const found: Record<string, Record<string, unknown>> = {}
  for (let depth = 1; depth <= segments.length; depth++) {
    const dir = segments.slice(0, depth).join("/")
    const key = join(cwd, dir)
    let read = cache.get(key)
    if (!read) {
      read = (async () => {
        for (const name of DIRECTORY_FILES) {
          const file = Bun.file(join(key, name))
          if (!(await file.exists())) continue
          const shown = relative(rootDir, join(key, name)).split(sep).join("/")
          const value = parseDataText(await file.text(), "yml", shown)
          if (!isObject(value)) throw new ContentError(HAMUR_E5357, { shown, kind: name })
          return value
        }
        return undefined
      })()
      cache.set(key, read)
    }
    const data = await read
    if (data) found[dir] = data
  }
  return Object.keys(found).length ? found : undefined
}

/** Reads a file of a transformer's extension through its `parse`. */
async function parseWith(
  ctx: LoaderContext,
  extension: string,
  id: string,
  shown: string,
  body: string,
): Promise<Record<string, unknown> | undefined> {
  const transformer = ctx.transformers.find(
    (item) => item.parse !== undefined && item.extensions.includes(`.${extension}`),
  )
  if (!transformer) return undefined
  let value: unknown
  try {
    value = await transformer.parse!({ id, path: shown, extension, body })
  } catch (error) {
    throw new ContentError(HAMUR_E5347, {
      shown,
      transformer: transformer.name,
      error: error instanceof Error ? error.message : String(error),
    })
  }
  if (!isObject(value)) throw new ContentError(HAMUR_E5348, { shown, transformer: transformer.name, hook: "parse" })
  return value
}

/** What a `source` desugars to; sources of one collection share a file list, so a file matched twice is read once. */
export function sourceLoader(source: CollectionSource, cacheDir?: string): ContentLoader {
  return {
    name: "glob",
    async load(ctx) {
      const directories = new Map<string, Promise<Record<string, unknown> | undefined>>()
      for (const file of await setupSources(ctx.rootDir, source, {
        ...(cacheDir === undefined ? {} : { cacheDir }),
        logger: ctx.logger,
      })) {
        const shown = relative(ctx.rootDir, file.file).split(sep).join("/")
        const transformed =
          !FORMATS.has(file.extension) &&
          ctx.transformers.some((item) => item.parse !== undefined && item.extensions.includes(`.${file.extension}`))
        if (file.extension === "mdx" && !transformed)
          throw new ContentError(HAMUR_E5370, { collection: ctx.collection, file: shown })
        if (!FORMATS.has(file.extension) && !transformed)
          throw new ContentError(HAMUR_E5355, {
            shown,
            extension: file.extension,
            kind: "a content format",
            formats: "md, yml, yaml, json, json5, toml, csv",
          })
        const text = await ctx.beforeParse({
          id: file.stem,
          path: shown,
          extension: file.extension,
          body: await Bun.file(file.file).text(),
        })
        const navigationDirs =
          ctx.type === "page" ? await directoryData(file.cwd, file.relative, directories, ctx.rootDir) : undefined
        const entry = {
          stem: file.stem,
          path: file.path,
          file: file.file,
          ...(navigationDirs ? { navigationDirs } : {}),
        }
        const dirs = navigationDirs ? `\0${JSON.stringify(navigationDirs)}` : ""
        if (file.extension === "md") {
          ctx.store.set({
            ...entry,
            id: file.stem,
            data: {},
            body: text,
            digest: ctx.digest(`${shown}\0${text}${dirs}`),
          })
          continue
        }
        const value = transformed
          ? (await parseWith(ctx, file.extension, file.stem, shown, text))!
          : parseDataText(text, file.extension, shown, ctx.csv)
        const options = file.extension === "csv" ? `\0${ctx.csv.delimiter}${ctx.csv.header}` : ""
        if (ctx.type === "page") {
          if (Array.isArray(value)) throw new ContentError(HAMUR_E5356, { shown })
          if (!isObject(value)) throw new ContentError(HAMUR_E5357, { shown, kind: "page" })
          const { body, ...data } = value
          const markdown = transformed && typeof body === "string"
          ctx.store.set({
            ...entry,
            id: file.stem,
            data: markdown ? data : value,
            ...(markdown ? { body } : {}),
            digest: ctx.digest(`${shown}\0${text}${dirs}${options}`),
          })
          continue
        }
        for (const [index, item] of (Array.isArray(value) ? value : [value]).entries()) {
          const label = Array.isArray(value) ? String(index) : undefined
          if (!isObject(item))
            throw new ContentError(HAMUR_E5350, { place: label === undefined ? shown : `${shown}: ${label}` })
          ctx.store.set({
            ...entry,
            id: label === undefined ? file.stem : `${file.stem}/${label}`,
            data: item,
            digest: ctx.digest(`${shown}\0${label ?? ""}\0${text}${options}`),
          })
        }
      }
    },
  }
}

export interface GlobOptions {
  /** A glob relative to `base`. */
  pattern: string
  /** A directory relative to `<rootDir>/content`; default that directory. */
  base?: string
  exclude?: string[]
  /** The path prefix of a page collection; default `/`. */
  prefix?: string
}

const GLOB_SOURCE = Symbol.for("@hamur/content:glob-source")

type GlobLoader = ContentLoader & { [GLOB_SOURCE]?: CollectionSource }

/** The source a `glob()` loader stands for; none for another loader. */
export const globSource = (loader: ContentLoader | undefined): CollectionSource | undefined =>
  (loader as GlobLoader | undefined)?.[GLOB_SOURCE]

/** Reads `.md`, `.yml`, `.yaml`, `.json`, `.json5`, `.toml` and `.csv` files matching `pattern` below `base`. */
export function glob({ pattern, base, exclude, prefix }: GlobOptions): ContentLoader {
  const source: CollectionSource = {
    include: pattern,
    ...(base === undefined ? {} : { cwd: base }),
    ...(exclude === undefined ? {} : { exclude }),
    ...(prefix === undefined ? {} : { prefix }),
  }
  const loader: GlobLoader = { ...sourceLoader(source), [GLOB_SOURCE]: source }
  return loader
}
