import { DiagnosticError } from "hamur/server/internal"
import { createError } from "hamur/server"
import { parseContentType } from "../runtime/mime.ts"
import type { BlobObject } from "../types.ts"
import { HAMUR_E5207 } from "../diagnostics/HAMUR_E5207.ts"
import { HAMUR_E5223 } from "../diagnostics/HAMUR_E5223.ts"

export type BlobSize = number | `${number}${"B" | "KB" | "MB" | "GB"}`

const UNITS = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 } as const

export function parseSize(size: BlobSize): { bytes: number; unit: keyof typeof UNITS; shown: string } {
  if (typeof size === "number" && Number.isFinite(size) && size >= 0)
    return { bytes: size, unit: "B", shown: `${size}B` }
  const match = typeof size === "string" ? /^(\d+(?:\.\d+)?)(B|KB|MB|GB)$/.exec(size) : null
  if (!match)
    throw new DiagnosticError(HAMUR_E5207, {
      subject: "ensureBlob maxSize",
      expected: 'a number of bytes or a size such as "8MB"',
      shown: JSON.stringify(size),
    })
  const unit = match[2] as keyof typeof UNITS
  return { bytes: Number(match[1]) * UNITS[unit], unit, shown: size as string }
}

const shownSize = (bytes: number, unit: keyof typeof UNITS) =>
  unit === "B" ? `${bytes}B` : `${(bytes / UNITS[unit]).toFixed(1)}${unit}`

/**
 * Throws a 400 when `blob` (a `Blob`, or the `BlobObject` of `head`) is over `maxSize` or its type is not in
 * `types` (a MIME type or a top-level type such as `image`). The type is the one the client sent; `serve` sandboxes active types whatever this check said.
 */
export function ensureBlob(blob: Blob | BlobObject, options: { maxSize?: BlobSize; types?: string[] }): void {
  if (options?.maxSize === undefined && options?.types === undefined)
    throw new DiagnosticError(HAMUR_E5223, { subject: "ensureBlob", requirement: "maxSize or types" })
  if (options.maxSize !== undefined) {
    const max = parseSize(options.maxSize)
    if (blob.size > max.bytes)
      throw createError({ status: 400, message: `File size ${shownSize(blob.size, max.unit)} is over ${max.shown}` })
  }
  if (options.types !== undefined) {
    const given = "contentType" in blob ? blob.contentType : blob.type
    const parsed = given ? parseContentType(given) : "application/octet-stream"
    const type = parsed?.split(";")[0]
    const allowed =
      type !== undefined &&
      options.types.some((entry) => {
        const wanted = entry.toLowerCase()
        return wanted.includes("/") ? type === wanted : type.split("/")[0] === wanted
      })
    if (!allowed)
      throw createError({
        status: 400,
        message: `File type ${type ?? given} is not allowed (allowed: ${options.types.join(", ")})`,
      })
  }
}
