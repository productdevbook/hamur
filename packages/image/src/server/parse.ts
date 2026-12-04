export type OutputExtension = "jpg" | "png" | "webp"

export interface ImageRequest {
  /** The modifier segment as written, which the parser checked is the one spelling. */
  modifiers: string
  fit?: "fill" | "inside" | "outside"
  flip: boolean
  flop: boolean
  h?: number
  q?: number
  rot?: 90 | 180 | 270
  v?: string
  w?: number
  /** A local source: the decoded path below the source dir, without the leading `/`. */
  path?: string
  /** A remote source: `https:` or `http:`, its host and its path as written. */
  remote?: { protocol: "https:" | "http:"; host: string; path: string }
  extension: OutputExtension
}

export interface ImageRefusal {
  status: number
  message: string
}

const KEYS = ["fit", "flip", "flop", "h", "q", "rot", "v", "w"] as const
type Key = (typeof KEYS)[number]
const FITS = ["fill", "inside", "outside"]
const EXTENSIONS: readonly string[] = ["jpg", "png", "webp"]
const MAX_SIZE = 16384
const INTEGER = /^[1-9]\d*$/
const HEX8 = /^[0-9a-f]{8}$/
const ENCODED_SEPARATOR = /%(?:2f|5c)/i

export const refuse = (status: number, message: string): ImageRefusal => ({ status, message: `image: ${message}` })
export const isRefusal = (value: unknown): value is ImageRefusal =>
  typeof value === "object" && value !== null && "status" in value && "message" in value
const escapes = (): ImageRefusal => refuse(400, "source path escapes the source dir")

function keyOf(token: string): Key | undefined {
  if (token === "flip" || token === "flop") return token
  const underscore = token.indexOf("_")
  const key = underscore < 1 ? "" : token.slice(0, underscore)
  return key === "flip" || key === "flop" ? undefined : KEYS.find((known) => known === key)
}

function integer(value: string, max: number): number | undefined {
  if (!INTEGER.test(value)) return undefined
  const number = Number(value)
  return number <= max ? number : undefined
}

/** Decoded segments of a local source, or `undefined` when one would leave the source dir. */
function sourceSegments(encoded: string): string[] | undefined {
  const segments: string[] = []
  for (const raw of encoded.split("/")) {
    if (ENCODED_SEPARATOR.test(raw)) return undefined
    let segment: string
    try {
      segment = decodeURIComponent(raw)
    } catch {
      return undefined
    }
    if (segment === "" || segment === "." || segment === ".." || /[/\\\0]/.test(segment)) return undefined
    segments.push(segment)
  }
  return segments
}

/** `<modifiers>/<source>.<extension>`, the part of the path after `_hamur/image/`, still percent-encoded. */
export function parseImagePath(rest: string): ImageRequest | ImageRefusal {
  const slash = rest.indexOf("/")
  const segment = slash < 0 ? rest : rest.slice(0, slash)
  const tokens = segment === "_" ? [] : segment.split(",")
  const keys: Key[] = []
  for (const token of tokens) {
    const key = keyOf(token)
    if (key === undefined) return refuse(400, `modifier ${JSON.stringify(token)} is not known (${KEYS.join(", ")})`)
    keys.push(key)
  }
  if (keys.some((key, i) => i > 0 && KEYS.indexOf(key) <= KEYS.indexOf(keys[i - 1]!))) {
    const first = new Map<Key, string>()
    for (const [i, token] of tokens.entries()) if (!first.has(keys[i]!)) first.set(keys[i]!, token)
    const canonical = KEYS.filter((key) => first.has(key)).map((key) => first.get(key)!)
    return refuse(400, `modifiers must be sorted and given once (write ${JSON.stringify(canonical.join(","))})`)
  }
  const request: ImageRequest = { modifiers: segment, flip: false, flop: false, extension: "webp" }
  for (const [i, token] of tokens.entries()) {
    const key = keys[i]!
    const value = token.slice(key.length + 1)
    switch (key) {
      case "fit":
        if (!FITS.includes(value))
          return refuse(400, `fit ${JSON.stringify(value)} is not made here (${FITS.join(", ")})`)
        request.fit = value as ImageRequest["fit"]
        break
      case "flip":
      case "flop":
        request[key] = true
        break
      case "h":
      case "w": {
        const size = integer(value, MAX_SIZE)
        if (size === undefined) return refuse(400, `${key} must be an integer from 1 to ${MAX_SIZE}`)
        request[key] = size
        break
      }
      case "q": {
        const quality = integer(value, 100)
        if (quality === undefined) return refuse(400, "q must be an integer from 1 to 100")
        request.q = quality
        break
      }
      case "rot":
        if (value !== "90" && value !== "180" && value !== "270") return refuse(400, "rot must be 90, 180 or 270")
        request.rot = Number(value) as 90 | 180 | 270
        break
      case "v":
        if (!HEX8.test(value)) return refuse(400, "v must be 8 lower-case hex digits")
        request.v = value
        break
    }
  }
  if (
    (request.h === undefined) !== (request.fit === undefined) ||
    (request.h !== undefined && request.w === undefined)
  ) {
    return refuse(400, "h and fit go together, with w")
  }
  const source = slash < 0 ? "" : rest.slice(slash + 1)
  const dot = source.lastIndexOf(".")
  const extension = dot < 0 || source.lastIndexOf("/") > dot ? "" : source.slice(dot + 1)
  if (!EXTENSIONS.includes(extension))
    return refuse(
      400,
      `output extension ${JSON.stringify(`.${extension}`)} is not made here (${EXTENSIONS.join(", ")})`,
    )
  request.extension = extension as OutputExtension
  const encoded = source.slice(0, dot)
  const remote = /^_(https?)\//.exec(encoded)
  if (remote) {
    const rest = encoded.slice(remote[0].length)
    const host = rest.split("/", 1)[0]!
    if (!host) return refuse(400, "a remote source names its host (_https/<host>/<path>)")
    request.remote = { protocol: remote[1] === "https" ? "https:" : "http:", host, path: rest.slice(host.length) }
    return request
  }
  const segments = sourceSegments(encoded)
  if (segments === undefined) return escapes()
  request.path = segments.join("/")
  return request
}
