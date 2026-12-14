import { readdir } from "node:fs/promises"
import { join, relative } from "node:path"

const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|vue|svelte|html|mdx?)$/i
const COMPONENT = /\b(?:Img|Picture|hamur-img|hamur-picture)\b/
const BRACED = /(?<![\w$.-])quality\s*=\s*\{([^{}]*)\}/g
const QUOTED = /(?<![\w$.-])(:|v-bind:|\[)?quality(\])?\s*=\s*(["'])(.*?)\3/g
const OBJECT = /(?<![\w$.-])quality\s*:\s*(["']?)(\d+)\1(?![\w.])/g
const INTEGER = /^(["']?)(\d+)\1$/

export interface QualityScan {
  /** The literal qualities, 1 to 100. */
  found: number[]
  /** True where a `quality` prop is set from an expression. */
  dynamic: boolean
}

const valid = (quality: number): boolean => quality >= 1 && quality <= 100

/** The qualities a file writes as literals in an `Img` or `Picture` prop or a `quality` modifier, and whether another is set from an expression. */
export function scanQualities(source: string): QualityScan {
  const found = new Set<number>()
  let dynamic = false
  const take = (value: string, expression: boolean) => {
    const match = INTEGER.exec(value.trim())
    if (match) {
      const quality = Number(match[2])
      if (valid(quality)) found.add(quality)
    } else if (expression) dynamic = true
  }
  if (!COMPONENT.test(source)) return { found: [], dynamic }
  for (const match of source.matchAll(BRACED)) take(match[1]!, true)
  for (const match of source.matchAll(QUOTED)) take(match[4]!, match[1] !== undefined)
  for (const match of source.matchAll(OBJECT)) take(match[2]!, false)
  return { found: [...found].sort((a, b) => a - b), dynamic }
}

async function* sourceFiles(dir: string): AsyncGenerator<string> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
  for (const entry of entries.toSorted((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* sourceFiles(path)
    else if (entry.isFile() && SOURCE_FILE.test(entry.name)) yield path
  }
}

/** The qualities written as literals below `dirs`, and the files that set one from an expression, relative to `rootDir`. */
export async function usedQualities(
  dirs: string[],
  rootDir: string,
): Promise<{ qualities: number[]; dynamic: string[] }> {
  const qualities = new Set<number>()
  const dynamic = new Set<string>()
  for (const dir of new Set(dirs))
    for await (const file of sourceFiles(dir)) {
      const scan = scanQualities(await Bun.file(file).text())
      for (const quality of scan.found) qualities.add(quality)
      if (scan.dynamic) dynamic.add(relative(rootDir, file).split("\\").join("/"))
    }
  return { qualities: [...qualities].sort((a, b) => a - b), dynamic: [...dynamic] }
}
