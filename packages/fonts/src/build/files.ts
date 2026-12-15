import { readFile } from "node:fs/promises"
import { extname, join } from "node:path"
import { sha256, writeAtomic } from "./cache.ts"
import type { FontFaceData, FontFormat } from "../types.ts"
import { DiagnosticError } from "hamur/kit"
import { downloadFailed, type FontProblem } from "./problems.ts"

export interface FontFiles {
  /** The faces with every remote `src` URL replaced by the absolute path of its downloaded file; a failed download keeps the URL. */
  localize(family: string, faces: FontFaceData[], glyphs?: string): Promise<FontFaceData[]>
}

const slugPart = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "")
const glyphsSlug = (glyphs: string | undefined): string | undefined => {
  const set = [...new Set(Array.from(glyphs ?? ""))].sort().join("")
  return set ? `g${new Bun.CryptoHasher("sha256").update(set).digest("hex").slice(0, 8)}` : undefined
}
const REMOTE = /^https?:\/\//i

function extension(url: string, format: FontFormat | undefined): string {
  const ext = extname(new URL(url).pathname).slice(1).toLowerCase()
  return /^(?:woff2|woff|ttf|otf)$/.test(ext) ? ext : (format ?? "woff2")
}

/** Each remote font URL is downloaded once to `<dir>/<family>-<weight>-<style>-<subset>.<ext>`; with `cache`, a file whose `.json` names the same URL and SHA-256 is kept between builds. */
export function createFontFiles(dir: string, report: (problem: FontProblem) => void, cache = true): FontFiles {
  const downloads = new Map<string, Promise<string | undefined>>()
  const owners = new Map<string, string>()

  const cached = async (target: string, url: string): Promise<boolean> => {
    try {
      const entry = JSON.parse(await readFile(`${target}.json`, "utf8")) as { url?: unknown; sha256?: unknown }
      return entry.url === url && entry.sha256 === sha256(await readFile(target))
    } catch {
      return false
    }
  }

  const download = async (url: string, name: string): Promise<string | undefined> => {
    const target = join(dir, name)
    try {
      if (cache && (await cached(target, url))) return target
      const response = await globalThis.fetch(url)
      if (!response.ok) {
        report(downloadFailed(url, String(response.status)))
        return undefined
      }
      const bytes = new Uint8Array(await response.arrayBuffer())
      await writeAtomic(target, bytes)
      await writeAtomic(`${target}.json`, JSON.stringify({ url, sha256: sha256(bytes) }))
      return target
    } catch (error) {
      if (error instanceof DiagnosticError) throw error
      report(downloadFailed(url, error instanceof Error ? error.message : String(error)))
      return undefined
    }
  }

  const fileName = (
    family: string,
    face: FontFaceData,
    url: string,
    format: FontFormat | undefined,
    glyphs: string | undefined,
  ): string => {
    const base = [family, face.weight ?? "400", face.style ?? "normal", face.subset, glyphsSlug(glyphs)]
      .filter((part) => part !== undefined && part !== "")
      .map((part) => slugPart(part!))
      .join("-")
    const ext = extension(url, format)
    let name = `${base}.${ext}`
    const owner = owners.get(name)
    if (owner !== undefined && owner !== url)
      name = `${base}-${new Bun.CryptoHasher("sha256").update(url).digest("hex").slice(0, 8)}.${ext}`
    owners.set(name, url)
    return name
  }

  return {
    async localize(family, faces, glyphs) {
      return Promise.all(
        faces.map(async (face) => ({
          ...face,
          src: await Promise.all(
            face.src.map(async (entry) => {
              if (!("url" in entry) || !REMOTE.test(entry.url)) return entry
              let pending = downloads.get(entry.url)
              if (!pending) {
                pending = download(entry.url, fileName(family, face, entry.url, entry.format, glyphs))
                downloads.set(entry.url, pending)
              }
              const path = await pending
              return path ? { ...entry, url: path } : entry
            }),
          ),
        })),
      )
    },
  }
}
