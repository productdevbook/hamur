import { existsSync } from "node:fs"
import { readFile, readdir } from "node:fs/promises"
import { dirname, join } from "node:path"
import type { FontFaceData, FontFormat, FontProvider, FontStyle } from "../types.ts"
import { weightRange } from "./css.ts"

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const FORMATS: FontFormat[] = ["woff2", "woff"]

async function packageDir(rootDir: string, scope: string, id: string): Promise<string | undefined> {
  for (let dir = rootDir; ; dir = dirname(dir)) {
    const found = join(dir, "node_modules", scope, id)
    if (existsSync(join(found, "files"))) return found
    if (dirname(dir) === dir) return undefined
  }
}

async function readJson(file: string): Promise<Record<string, any> | undefined> {
  try {
    return JSON.parse(await readFile(file, "utf8"))
  } catch {
    return undefined
  }
}

/** `npm`: the app's installed `@fontsource/<id>` and `@fontsource-variable/<id>`; a weight range takes the variable package when it is installed. */
export function createNpmProvider(scope: { rootDir: string }): FontProvider {
  return {
    name: "npm",
    async resolveFont(family, options) {
      const id = family.toLowerCase().trim().replace(/\s+/g, "-")
      const [staticDir, variableDir] = await Promise.all([
        packageDir(scope.rootDir, "@fontsource", id),
        packageDir(scope.rootDir, "@fontsource-variable", id),
      ])
      if (!staticDir && !variableDir) return undefined
      const wanted = options.weights.map(weightRange)
      const useVariable =
        variableDir !== undefined && (staticDir === undefined || options.weights.some((weight) => weight.includes(" ")))
      const dir = useVariable ? variableDir! : staticDir!
      const [files, unicode, metadata] = await Promise.all([
        readdir(join(dir, "files")),
        readJson(join(dir, "unicode.json")),
        readJson(join(dir, "metadata.json")),
      ])
      const pattern = new RegExp(
        `^${escape(id)}-(.+)-(${useVariable ? "wght" : "\\d+"})-(normal|italic)\\.(woff2|woff)$`,
      )
      const range = metadata?.variable?.wght
      const groups = new Map<string, FontFaceData & { subset: string }>()
      for (const file of files) {
        const match = pattern.exec(file)
        if (!match) continue
        const [, subset, axis, style, extension] = match as unknown as [string, string, string, string, FontFormat]
        if (
          !options.subsets.includes(subset) ||
          !options.styles.includes(style as FontStyle) ||
          !options.formats.includes(extension)
        )
          continue
        if (!useVariable && !wanted.some(([low, high]) => Number(axis) >= low && Number(axis) <= high)) continue
        if (useVariable && extension !== "woff2") continue
        const weight = useVariable ? (range ? `${range.min} ${range.max}` : undefined) : axis
        const key = `${weight ?? ""}\0${style}\0${subset}`
        const face: FontFaceData & { subset: string } = groups.get(key) ?? {
          src: [],
          style,
          subset,
          ...(weight ? { weight } : {}),
          ...(unicode?.[subset] ? { unicodeRange: unicode[subset] } : {}),
        }
        face.src.push({ url: join(dir, "files", file), format: extension })
        groups.set(key, face)
      }
      const order = (face: FontFaceData) => [
        Number(weightRange(face.weight ?? "400")[0]),
        face.style === "italic" ? 1 : 0,
        options.subsets.indexOf(face.subset!),
      ]
      const fonts = [...groups.values()]
        .map((face) => ({
          ...face,
          src: [...face.src].sort(
            (a, b) =>
              FORMATS.indexOf((a as { format: FontFormat }).format) -
              FORMATS.indexOf((b as { format: FontFormat }).format),
          ),
        }))
        .sort((a, b) => {
          const [x, y] = [order(a), order(b)]
          return x[0]! - y[0]! || x[1]! - y[1]! || x[2]! - y[2]!
        })
      return fonts.length ? { fonts } : undefined
    },
  }
}
