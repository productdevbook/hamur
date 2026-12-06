import { readdir, readFile } from "node:fs/promises"
import { join, relative, sep } from "node:path"

const MEASURED = new Set(["report.json", "trace.json"])

/** Every file of `<root>/.output`, by its path from there with `/`, as bytes. */
export async function outputOf(root: string): Promise<Map<string, Buffer>> {
  const dir = join(root, ".output")
  const entries = (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
  const files = new Map<string, Buffer>()
  for (const name of entries.map((entry) => relative(dir, join(entry.parentPath, entry.name))).toSorted())
    files.set(name.split(sep).join("/"), await readFile(join(dir, name)))
  return files
}

const sha256 = (bytes: Buffer) => new Bun.CryptoHasher("sha256").update(bytes).digest("hex")

/** `report.json` and `trace.json` describe a build and differ between two builds of one tree. */
export const measured = (path: string): boolean => MEASURED.has(path.split("/").at(-1)!)

export function differing(a: Map<string, Buffer>, b: Map<string, Buffer>): string[] {
  return [...a.keys()].filter((path) => !measured(path) && sha256(a.get(path)!) !== sha256(b.get(path)!))
}

/** `<label>: <n> of <m> files differ: …` with the bytes around the first difference, or `undefined` when none does. */
export function differenceLine(label: string, a: Map<string, Buffer>, b: Map<string, Buffer>): string | undefined {
  const compared = [...a.keys()].filter((path) => !measured(path)).length
  const found = differing(a, b)
  if (!found.length) return undefined
  const first = found[0]!
  const [x, y] = [a.get(first)!, b.get(first) ?? Buffer.alloc(0)]
  let at = 0
  while (at < x.length && x[at] === y[at]) at++
  const around = (bytes: Buffer) => JSON.stringify(bytes.subarray(Math.max(0, at - 60), at + 60).toString("utf8"))
  return `${label}: ${found.length} of ${compared} files differ: ${found.join(", ")}; ${first} first differs at byte ${at}: ${around(x)} against ${around(y)}`
}
