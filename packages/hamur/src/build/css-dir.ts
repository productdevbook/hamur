import { shiftMappings, shiftSourceColumns, type ColumnShift, type RawSourceMap } from "../shared/sourcemap.ts"
import { join } from "node:path"
import { cutSheet } from "./css-pieces.ts"
import type { ChainStep } from "./transform-chain.ts"

/** The properties Bun's CSS bundler turns into `:lang()` rules for the browsers of `CSS_TARGET`, each measured (see css-dir.test.ts). */
const LOGICAL = String.raw`inset-inline(?:-start|-end)?|border-(?:start|end)-(?:start|end)-radius`
const PROPERTY = new RegExp(String.raw`(?<![\w-])(${LOGICAL})(?=\s*:)`, "gi")
const TRANSITION = /(?<![\w-])(transition(?:-property)?\s*:)([^;{}]*)/gi
const TRANSITIONED = /(?<![\w-])(inset-inline-(?:start|end))(?![\w-])/gi
const FONT = /(?<![\w-])(font(?:-family)?\s*:)((?:\/\*[^]*?\*\/|[^;{}])*)/gi
/** Comments and strings are matched first and kept: a quoted `"system-ui"` is a family of that name, not the generic one. */
const SYSTEM_UI = /\/\*[^]*?\*\/|"[^"]*"|'[^']*'|(?<![\w-])system-ui(?![\w-])/gi
const PREFIX = "-hamur-"
const HELD = new RegExp(String.raw`-hamur-(${LOGICAL}|system-ui)(?![\w-])`, "g")

/**
 * For the browsers of `CSS_TARGET`, the targets Bun 1.4 had, Bun's CSS bundler lowers these logical properties and their names in `transition`
 * to `:lang()` lists, which follow the language and ignore the `dir` attribute, and adds eight named fonts after `system-ui`, which Firefox 78
 * lacks; for its own targets it does neither. Each is written as a name Bun does not know, and put back after the build.
 */
export const protectCssDir = (css: string): string =>
  css
    .replace(PROPERTY, (_, name: string) => `-hamur-${name.toLowerCase()}`)
    .replace(
      TRANSITION,
      (_, head: string, value: string) => head + value.replace(TRANSITIONED, (name) => `-hamur-${name.toLowerCase()}`),
    )
    .replace(
      FONT,
      (_, head: string, value: string) =>
        head + value.replace(SYSTEM_UI, (text) => (/^["'/]/.test(text) ? text : "-hamur-system-ui")),
    )

export const restoreCssDir = (css: string): string => css.replace(HELD, "$1")

/** Protects the logical properties and `system-ui` of each stylesheet; `restoreCssDir` writes them back after the build. */
export const cssDirStep: ChainStep = {
  name: "hamur:css-dir",
  files: /\.css$/,
  sees: (path) => /\.(?:css|s[ac]ss|less|styl)$/.test(path),
  code: /inset-inline|-radius|system-ui/i,
  transform: (code, { loader, dev }) => (loader === "css" && !dev ? protectCssDir(code) : undefined),
}

/** Where `restoreCssDir` moves the columns of `css`. */
function restoredShifts(css: string): ColumnShift[] {
  if (!css.includes(PREFIX)) return []
  return css
    .split("\n")
    .flatMap((text, line) =>
      [...text.matchAll(HELD)].map((found) => ({ line, end: found.index + found[0].length, delta: -PREFIX.length })),
    )
}

/** The source map of `css`, a file with protected names, for the text `restoreCssDir` gives. */
export function restoreCssDirMap<T extends RawSourceMap>(map: T, css: string): T {
  const sources = (map.sourcesContent ?? []).map((content) => restoredShifts(content ?? ""))
  return {
    ...map,
    mappings: shiftSourceColumns(shiftMappings(map.mappings, restoredShifts(css)), sources),
    ...(map.sourcesContent
      ? { sourcesContent: map.sourcesContent.map((content) => (content ? restoreCssDir(content) : content)) }
      : {}),
  }
}

const INLINE_MAP = /(\/\*# sourceMappingURL=data:application\/json;base64,)([A-Za-z0-9+/=]+)(?= \*\/\s*$)/

/** Restores the protected names in the CSS files a build wrote to `outdir`, and in their source maps and the sizes of `metafile`. */
export async function restoreCssDirFiles(
  outputs: readonly Bun.BuildArtifact[],
  metafile?: Bun.BuildMetafile,
  outdir = "",
): Promise<void> {
  const listed = new Map(Object.entries(metafile?.outputs ?? {}).map(([path, output]) => [join(outdir, path), output]))
  const maps = new Set(outputs.filter(({ kind }) => kind === "sourcemap").map(({ path }) => path))
  await Promise.all(
    outputs
      .filter((artifact) => artifact.path.endsWith(".css"))
      .map(async ({ path }) => {
        const text = await Bun.file(path).text()
        if (!text.includes(PREFIX)) return
        const restored = restoreCssDir(text)
        if (restored === text) return
        const output = listed.get(path)
        if (output) {
          for (const [input, piece] of cutSheet(new TextEncoder().encode(text), output.inputs) ?? [])
            output.inputs[input]!.bytesInOutput -= PREFIX.length * [...piece.matchAll(HELD)].length
          output.bytes = Buffer.byteLength(restored)
        }
        const map = `${path}.map`
        if (maps.has(map))
          await Bun.write(map, JSON.stringify(restoreCssDirMap((await Bun.file(map).json()) as RawSourceMap, text)))
        await Bun.write(
          path,
          restored.replace(INLINE_MAP, (_, head: string, encoded: string) => {
            const inline = JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as RawSourceMap
            return head + Buffer.from(JSON.stringify(restoreCssDirMap(inline, text))).toString("base64")
          }),
        )
      }),
  )
}
