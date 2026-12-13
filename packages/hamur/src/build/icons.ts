import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { extname, join } from "node:path"
import { shownPath } from "../config/errors.ts"
import { findPublicFile } from "./layers.ts"
import { assetName, sha256Hex } from "./assets.ts"
import { clientOutDir } from "./client.ts"
import type { HamurContext } from "./context.ts"
import { iconSizes } from "./image-size.ts"
import { publicPath } from "./shared.ts"

const ICON_FILE = /^(favicon|icon|apple-icon)(\d*)\.(ico|png|svg|jpe?g)$/
const TYPES: Record<string, string> = {
  ico: "image/x-icon",
  png: "image/png",
  svg: "image/svg+xml",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
}
const RANK = { favicon: 0, icon: 1, "apple-icon": 2 }

export interface IconFile {
  file: string
  /** `favicon.ico` is emitted under its own name; every other icon under a content hash. */
  hashed: boolean
  bytes: Uint8Array<ArrayBuffer>
  url: string
  link: Record<string, string>
}

/** Whether `name` is a file of `app/` the icon rules take; none of them is a page. */
export function isIconName(name: string): boolean {
  const found = ICON_FILE.exec(name)
  if (!found) return false
  const [, base, digits, extension] = found as unknown as [string, keyof typeof RANK, string, string]
  if (base === "favicon") return digits === "" && extension === "ico"
  return base === "icon" || extension === "png" || extension.startsWith("jp")
}

/** The icon files of `app/` in link order, each with the URL it is served at and the head link for it. */
export function scanIcons(hamur: HamurContext): IconFile[] {
  const { srcDir, rootDir, app } = hamur.options
  let names: string[]
  try {
    names = readdirSync(srcDir).filter(isIconName)
  } catch {
    return []
  }
  if (names.includes("favicon.ico") && findPublicFile(hamur.options, "favicon.ico") !== undefined)
    throw new DiagnosticError("HAMUR_E1378", diagnostic("HAMUR_E1378", {}))
  const order = (name: string) => {
    const [, base, digits] = ICON_FILE.exec(name)! as unknown as [string, keyof typeof RANK, string]
    return [RANK[base], digits === "" ? -1 : Number(digits)] as const
  }
  names.sort((a, b) => order(a)[0] - order(b)[0] || order(a)[1] - order(b)[1] || a.localeCompare(b))
  return names.map((name) => {
    const file = join(srcDir, name)
    const bytes = readFileSync(file)
    const extension = extname(name).slice(1)
    const sizes = iconSizes(bytes, extension, shownPath(rootDir, file))
    const hashed = name !== "favicon.ico"
    const url = hashed
      ? `${publicPath(hamur)}${assetName(file, sha256Hex(bytes))}`
      : `${app.baseURL.replace(/\/*$/, "")}/favicon.ico`
    const link: Record<string, string> = name.startsWith("apple-icon")
      ? { rel: "apple-touch-icon", href: url, sizes }
      : name === "favicon.ico"
        ? { rel: "icon", href: url, sizes }
        : { rel: "icon", href: url, type: TYPES[extension.toLowerCase()]!, sizes }
    return { file, hashed, bytes, url, link }
  })
}

/** The head links of the icon files. */
export function iconLinks(hamur: HamurContext): Record<string, string>[] {
  return scanIcons(hamur).map(({ link }) => link)
}

/** Writes the icon files into the build output: `favicon.ico` beside the public files, the others with the client assets. */
export function emitIcons(hamur: HamurContext): void {
  for (const icon of scanIcons(hamur)) {
    const directory = icon.hashed ? clientOutDir(hamur) : join(hamur.options.outputDir, "public")
    mkdirSync(directory, { recursive: true })
    writeFileSync(
      join(directory, icon.hashed ? icon.url.slice(icon.url.lastIndexOf("/") + 1) : "favicon.ico"),
      icon.bytes,
    )
  }
}
