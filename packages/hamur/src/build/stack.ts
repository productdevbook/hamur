import { dirname, isAbsolute, relative, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { createSourceMapper, type SourceMapV3 } from "../shared/sourcemap.ts"

const FRAME = /^(\s*at (?:.*? \()?)(.+?):(\d+):(\d+)(\)?\s*)$/

/** A source Bun names by its plugin namespace, such as `hamur-virtual:#hamur/routes`; a drive has one letter. */
const NAMESPACED = /^[a-z][\w-]+:/i

type Mapper = ReturnType<typeof createSourceMapper>

async function mapperOf(file: string, maps: Map<string, Mapper | undefined>): Promise<Mapper | undefined> {
  if (maps.has(file)) return maps.get(file)
  const source = Bun.file(`${file}.map`)
  const mapper = (await source.exists()) ? createSourceMapper((await source.json()) as SourceMapV3) : undefined
  maps.set(file, mapper)
  return mapper
}

/** The file a frame names, as a path; `undefined` for `node:` and native frames. */
function frameFile(text: string): string | undefined {
  const path = text.startsWith("file://") ? fileURLToPath(text.split("?")[0]!) : text.split("?")[0]!
  return isAbsolute(path) ? path : undefined
}

const shown = (rootDir: string, file: string) => {
  const path = relative(rootDir, file)
  return (path.startsWith("..") || isAbsolute(path) ? file : path).split(sep).join("/")
}

/**
 * `stack` with each frame in a built server file of `serverDir` replaced by the source file, line and column its
 * map gives, below `rootDir` (`app/pages/x.load.ts:3:9`); a source resolves beside its map, and a
 * virtual module keeps its name (`hamur-virtual:#hamur/routes:3:9`).
 */
export async function mapStack(stack: string, serverDir: string, rootDir: string): Promise<string> {
  const maps = new Map<string, Mapper | undefined>()
  const lines: string[] = []
  for (const line of stack.split("\n")) {
    const frame = FRAME.exec(line)
    const file = frame && frameFile(frame[2]!)
    const mapper = file && file.startsWith(`${resolve(serverDir)}${sep}`) ? await mapperOf(file, maps) : undefined
    const original = mapper?.(Number(frame![3]), Number(frame![4]))
    if (!frame || !original) {
      lines.push(file && frame ? `${frame[1]}${shown(rootDir, file)}:${frame[3]}:${frame[4]}${frame[5]}` : line)
      continue
    }
    const { source } = original
    const name = NAMESPACED.test(source) ? source : shown(rootDir, resolve(dirname(file!), source))
    lines.push(`${frame[1]}${name}:${original.line}:${original.column}${frame[5]}`)
  }
  return lines.join("\n")
}
