import type { Dirent } from "node:fs"
import { readdir } from "node:fs/promises"
import { basename, join, sep } from "node:path"
import type { FontFaceData, FontFormat, FontProvider } from "../types.ts"

export interface LocalScope {
  /** `<srcDir>/assets/fonts` of the app and each layer: files the asset pipeline hashes. */
  assetDirs: string[]
  /** `public/` of the app and each layer: files that keep their public URL. */
  publicDirs: string[]
  baseURL: string
  /** Whether Bun leaves a root-absolute `url(/x.woff2)` alone; when it does not, a public file is written with its absolute path, which the asset pipeline resolves. */
  publicUrlsKept(): Promise<boolean>
}

const EXTENSION = /\.(woff2|woff|ttf|otf)$/i
const FORMAT_ORDER: FontFormat[] = ["woff2", "woff", "ttf", "otf"]
const WEIGHT_NAMES: Record<string, number> = {
  thin: 100,
  hairline: 100,
  extralight: 200,
  ultralight: 200,
  light: 300,
  regular: 400,
  normal: 400,
  book: 400,
  medium: 500,
  semibold: 600,
  demibold: 600,
  bold: 700,
  extrabold: 800,
  ultrabold: 800,
  black: 900,
  heavy: 900,
}

const normal = (text: string): string => text.toLowerCase().replace(/[\s_-]+/g, "")

function modifiers(rest: string): { weight?: string; style: string } | undefined {
  let weight: string | undefined
  let style = "normal"
  for (const raw of rest.split(/[-_ ]+/).filter(Boolean)) {
    let token = raw.toLowerCase()
    const slanted = /^(.*?)(italic|oblique)$/.exec(token)
    if (slanted) {
      style = slanted[2]!
      token = slanted[1]!
      if (token === "") continue
    }
    if (/^\d{1,4}$/.test(token) && Number(token) >= 1 && Number(token) <= 1000) weight = String(Number(token))
    else if (token in WEIGHT_NAMES) weight = String(WEIGHT_NAMES[token])
    else return undefined
  }
  return { ...(weight ? { weight } : {}), style }
}

/** `local`: `<Family>.<ext>` or `<Family>-<weight>[-<style>].<ext>`, the family compared without case, spaces and hyphens; a weight is a number or `thin` to `black`. */
export function parseFontFile(
  file: string,
  family: string,
): { weight?: string; style: string; format: FontFormat } | undefined {
  const extension = EXTENSION.exec(file)
  if (!extension) return undefined
  const stem = basename(file).slice(0, -extension[0].length)
  const target = normal(family)
  for (let at = 0; at <= stem.length; at++) {
    if (at < stem.length && !/[-_ ]/.test(stem[at]!)) continue
    if (normal(stem.slice(0, at)) !== target) continue
    const parsed = modifiers(stem.slice(at + 1))
    if (parsed) return { ...parsed, format: extension[1]!.toLowerCase() as FontFormat }
  }
  return undefined
}

interface Found {
  absolute: string
  /** The path below its directory, `/`-separated. */
  relative: string
  pub: boolean
}

async function list(dir: string, pub: boolean): Promise<Found[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch((): Dirent[] => [])
  return entries
    .filter((entry) => entry.isFile() && EXTENSION.test(entry.name))
    .map((entry) => {
      const absolute = join(entry.parentPath, entry.name)
      return {
        absolute,
        relative: absolute
          .slice(dir.length + 1)
          .split(sep)
          .join("/"),
        pub,
      }
    })
    .sort((a, b) => a.relative.localeCompare(b.relative))
}

export function createLocalProvider(scope: LocalScope): FontProvider {
  let index: Promise<Found[]> | undefined
  const files = () =>
    (index ??= Promise.all([
      ...scope.assetDirs.map((dir) => list(dir, false)),
      ...scope.publicDirs.map((dir) => list(dir, true)),
    ]).then((lists) => lists.flat()))
  const publicUrl = (relative: string): string => `${scope.baseURL.replace(/\/+$/, "")}/${encodeURI(relative)}`
  return {
    name: "local",
    async resolveFont(family) {
      const faces = new Map<string, { weight?: string; style: string; src: Map<FontFormat, string> }>()
      let kept: boolean | undefined
      for (const file of await files()) {
        const parsed = parseFontFile(file.relative, family)
        if (!parsed) continue
        const key = `${parsed.weight ?? ""}\0${parsed.style}`
        const face = faces.get(key) ?? {
          ...(parsed.weight ? { weight: parsed.weight } : {}),
          style: parsed.style,
          src: new Map(),
        }
        faces.set(key, face)
        if (face.src.has(parsed.format)) continue
        if (file.pub) kept ??= await scope.publicUrlsKept()
        face.src.set(parsed.format, file.pub && kept ? publicUrl(file.relative) : file.absolute)
      }
      if (faces.size === 0) return undefined
      const fonts: FontFaceData[] = [...faces.values()]
        .sort((a, b) => Number(a.weight ?? 400) - Number(b.weight ?? 400) || a.style.localeCompare(b.style))
        .map((face) => ({
          src: FORMAT_ORDER.filter((format) => face.src.has(format)).map((format) => ({
            url: face.src.get(format)!,
            format,
          })),
          ...(face.weight ? { weight: face.weight } : {}),
          style: face.style,
        }))
      return { fonts }
    },
  }
}
