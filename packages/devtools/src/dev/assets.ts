import { link, lstat, mkdir, open, realpath, rename, unlink } from "node:fs/promises"
import { dirname, extname, isAbsolute, join, relative, sep } from "node:path"
import type { DevPublicAsset } from "hamur/kit"
import { json } from "./handler.ts"

export type AssetType = "image" | "font" | "text" | "other"

const shown = (rootDir: string, path: string): string => {
  if (!isAbsolute(path)) return path
  const inside = relative(rootDir, path)
  return inside.startsWith("..") || isAbsolute(inside) ? path : inside.split(sep).join("/")
}

/** `api/assets`: one public file; `module` marks a module's asset, which the tab shows read-only. */
export interface AssetRow {
  url: string
  file?: string
  bytes: number
  type: AssetType
  width?: number
  height?: number
  module?: string
}

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024

const MULTIPART_SLACK = 64 * 1024

const TOO_LARGE = "File is over 50 MB"
const NOT_MULTIPART = "The body must be multipart/form-data with one file part"
const BAD_NAME = "A file name may not hold .. or a slash"

const EXTENSIONS: Record<AssetType, string[]> = {
  image: ["png", "jpg", "jpeg", "gif", "webp", "avif", "svg", "ico", "bmp", "tif", "tiff", "heic"],
  font: ["woff", "woff2", "ttf", "otf", "eot"],
  text: [
    "txt",
    "md",
    "json",
    "xml",
    "csv",
    "css",
    "js",
    "mjs",
    "html",
    "htm",
    "webmanifest",
    "yml",
    "yaml",
    "toml",
    "map",
  ],
  other: [],
}

const TYPES = new Map(
  Object.entries(EXTENSIONS).flatMap(([type, extensions]) =>
    extensions.map((extension) => [`.${extension}`, type as AssetType] as const),
  ),
)

/** Bun.Image decodes no SVG or icon. */
const RASTER = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".bmp", ".tif", ".tiff", ".heic"])

export const assetType = (path: string): AssetType => TYPES.get(extname(path).toLowerCase() as `.${string}`) ?? "other"

/** Width and height from the image's header with `Bun.Image`; `undefined` when it does not decode. */
export async function imageSize(input: Blob | Uint8Array): Promise<{ width: number; height: number } | undefined> {
  try {
    const { width, height } = await new Bun.Image(input).metadata()
    return { width, height }
  } catch {
    return undefined
  }
}

/** One row of `api/assets`; `undefined` for a file gone since it was listed. */
export async function assetRow(rootDir: string, baseURL: string, asset: DevPublicAsset): Promise<AssetRow | undefined> {
  let bytes: number
  let input: Blob | Uint8Array
  if (asset.bytes) {
    bytes = asset.bytes.length
    input = asset.bytes
  } else {
    const file = Bun.file(asset.file!)
    const info = await file.stat().catch(() => undefined)
    if (!info?.isFile()) return undefined
    bytes = info.size
    input = file
  }
  const type = assetType(asset.path)
  const size = type === "image" && RASTER.has(extname(asset.path).toLowerCase()) ? await imageSize(input) : undefined
  return {
    url: `${baseURL}${asset.path.slice(1)}`,
    ...(asset.file ? { file: shown(rootDir, asset.file) } : {}),
    bytes,
    type,
    ...size,
    ...(asset.source === "public"
      ? {}
      : { module: asset.module ?? (asset.source === "dir" ? "addPublicAssets" : "emitPublicAsset") }),
  }
}

/** GET `api/assets`: `public/` files, then module assets, sorted by URL. */
export async function assetsAnswer(rootDir: string, baseURL: string, assets: DevPublicAsset[]): Promise<AssetRow[]> {
  const rows = await Promise.all(assets.map((asset) => assetRow(rootDir, baseURL, asset)))
  return rows.filter((row): row is AssetRow => row !== undefined)
}

/** The reason `name` cannot be written as `public/<name>`, or `undefined`. */
export function nameProblem(name: string): string | undefined {
  if (name === "") return "The file part has no name"
  if (name.includes("..") || name.includes("/") || name.includes("\\")) return BAD_NAME
  if (/[\u0000-\u001f\u007f]/.test(name)) return "A file name may not hold a control character"
  if (name.startsWith(".")) return "A file name may not start with a dot"
  return undefined
}

/** The body, read until it passes `limit` bytes; past it the stream errors and the rest is not read. */
function capped(
  body: ReadableStream<Uint8Array>,
  limit: number,
): { stream: ReadableStream<Uint8Array>; over: () => boolean } {
  let seen = 0
  const stream = body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        seen += chunk.byteLength
        if (seen > limit) controller.error(new Error(TOO_LARGE))
        else controller.enqueue(chunk)
      },
    }),
  )
  return { stream, over: () => seen > limit }
}

export interface UploadOptions {
  rootDir: string
  publicDir: string
  baseURL: string
  rows: () => Promise<AssetRow[]>
}

/** A case-insensitive disk holds one file for `/Logo.png` and `/logo.png`. */
const foldCase = (url: string): string => url.normalize("NFC").toLowerCase()

const isCode = (error: unknown, code: string): boolean => (error as { code?: unknown } | null)?.code === code

/** POST `api/assets`: writes the one `file` part as `public/<name>`; an existing file needs `?overwrite=1`. */
export async function uploadAsset(request: Request, options: UploadOptions): Promise<Response> {
  const type = request.headers.get("content-type") ?? ""
  if (!type.toLowerCase().startsWith("multipart/form-data") || !request.body) return json({ error: NOT_MULTIPART }, 400)
  const limit = MAX_UPLOAD_BYTES + MULTIPART_SLACK
  if (Number(request.headers.get("content-length") ?? 0) > limit) return json({ error: TOO_LARGE }, 413)
  const body = capped(request.body, limit)
  let form: FormData
  try {
    form = await new Response(body.stream, { headers: { "content-type": type } }).formData()
  } catch {
    return json({ error: body.over() ? TOO_LARGE : NOT_MULTIPART }, body.over() ? 413 : 400)
  }
  const parts = form.getAll("file")
  const file = parts[0]
  if (parts.length !== 1 || file === undefined || typeof file === "string") return json({ error: NOT_MULTIPART }, 400)
  if (file.size > MAX_UPLOAD_BYTES) return json({ error: TOO_LARGE }, 413)
  const problem = nameProblem(file.name)
  if (problem) return json({ error: problem }, 400)

  const url = `${options.baseURL}${file.name}`
  const folded = foldCase(url)
  const held = (await options.rows()).find((row) => row.module !== undefined && foldCase(row.url) === folded)
  if (held) return json({ error: `${url} comes from ${held.module}; module assets are read-only` }, 409)

  await mkdir(options.publicDir, { recursive: true })
  const dir = await realpath(options.publicDir)
  const target = join(dir, file.name)
  if (dirname(target) !== dir) return json({ error: BAD_NAME }, 400)
  const overwrite = new URL(request.url).searchParams.get("overwrite") === "1"
  const existing = await lstat(target).catch(() => undefined)
  if (existing && !existing.isFile()) return json({ error: `public/${file.name} is not a regular file` }, 409)
  const exists = `public/${file.name} exists; send overwrite=1 to replace it`
  if (existing && !overwrite) return json({ error: exists }, 409)
  const temp = join(dir, `.hamur-upload-${crypto.randomUUID()}`)
  try {
    await (await open(temp, "wx")).close()
    await Bun.write(temp, file)
    if (overwrite) await rename(temp, target)
    else {
      const linked = await link(temp, target).then(
        () => true,
        (error: unknown) => {
          if (isCode(error, "EEXIST")) return false
          throw error
        },
      )
      if (!linked) return json({ error: exists }, 409)
    }
  } finally {
    await unlink(temp).catch(() => {})
  }
  const row = await assetRow(options.rootDir, options.baseURL, {
    path: `/${file.name}`,
    source: "public",
    file: join(options.publicDir, file.name),
  })
  return json(row, existing ? 200 : 201)
}
