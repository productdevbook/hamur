import { ASSETS_DIR, IMAGE_ROUTE, localPath, REMOTE } from "../runtime/source.ts"
import type { ImageFormat, ImageProvider, ImageSources } from "../types.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6010 } from "../diagnostics/HAMUR_E6010.ts"
import { HAMUR_E6011 } from "../diagnostics/HAMUR_E6011.ts"
import { HAMUR_E6012 } from "../diagnostics/HAMUR_E6012.ts"
import { HAMUR_E6013 } from "../diagnostics/HAMUR_E6013.ts"
import { HAMUR_E6014 } from "../diagnostics/HAMUR_E6014.ts"

const SOURCE_FORMATS = new Map<string, ImageFormat>([
  ["jpg", "jpeg"],
  ["jpeg", "jpeg"],
  ["png", "png"],
  ["webp", "webp"],
])
const EXTENSIONS = new Map<ImageFormat, string>([
  ["jpeg", "jpg"],
  ["png", "png"],
  ["webp", "webp"],
])
const ROTATIONS = [90, 180, 270]
const MAX_SIZE = 16384

function extensionOf(path: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1)
  const dot = name.lastIndexOf(".")
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase()
}

function integer(key: string, value: number, max: number): string {
  if (!Number.isInteger(value) || value < 1 || value > max) throw new DiagnosticError(HAMUR_E6010, { key, max, value })
  return `${key}_${value}`
}

/** The built-in `hamur` provider; `sources` is `#hamur/image/sources`, `route` the endpoint's path below `baseURL`, `assetsDir` the build assets dir below it. */
export function createHamurProvider(sources: ImageSources, route = IMAGE_ROUTE, assetsDir = ASSETS_DIR): ImageProvider {
  return {
    formats: ["jpeg", "png", "webp"],
    negotiates: false,
    fits: ["fill", "inside", "outside"],
    modifiers: ["rotate", "flip", "flop"],
    getImage(src, { modifiers: m, baseURL }) {
      let source: string
      let own: string
      let query = ""
      let v: string | undefined
      if (REMOTE.test(src)) {
        const url = new URL(src)
        const path = url.pathname.slice(1)
        own = extensionOf(path)
        source = `${url.protocol === "https:" ? "_https" : "_http"}/${url.host}/${path}`
        query = url.search
      } else {
        const path = localPath(src, baseURL)
        if (path.startsWith("_https/") || path.startsWith("_http/")) throw new DiagnosticError(HAMUR_E6011, { path })
        own = extensionOf(path)
        source = path
        if (!(assetsDir !== "" && path.startsWith(assetsDir)) && !path.startsWith(route)) v = sources[`/${path}`]?.[3]
      }
      const sourceFormat = SOURCE_FORMATS.get(own)
      if (sourceFormat === undefined) return src
      const extension = EXTENSIONS.get(m.format ?? sourceFormat)
      if (extension === undefined) throw new DiagnosticError(HAMUR_E6012, { format: String(m.format) })
      const parts: string[] = []
      if (m.width === undefined && (m.fit !== undefined || m.height !== undefined)) {
        throw new DiagnosticError(HAMUR_E6013, { what: m.fit === undefined ? "height" : `fit "${m.fit}"` })
      }
      const boxed = m.fit !== undefined && m.height !== undefined
      if (boxed) parts.push(`fit_${m.fit}`)
      if (m.flip === true) parts.push("flip")
      if (m.flop === true) parts.push("flop")
      if (boxed) parts.push(integer("h", m.height!, MAX_SIZE))
      if (m.quality !== undefined) parts.push(integer("q", m.quality, 100))
      if (m.rotate !== undefined) {
        if (!ROTATIONS.includes(m.rotate)) throw new DiagnosticError(HAMUR_E6014, { value: m.rotate })
        parts.push(`rot_${m.rotate}`)
      }
      if (v !== undefined) parts.push(`v_${v}`)
      if (m.width !== undefined) parts.push(integer("w", m.width, MAX_SIZE))
      return `${baseURL}${route}${parts.length ? parts.join(",") : "_"}/${source}.${extension}${query}`
    },
  }
}
