import { basename, extname } from "node:path"
import { publicPathOf } from "../shared/public-url.ts"
import type { HamurContext } from "./context.ts"

export function sha256Hex(data: string | Uint8Array): string {
  return new Bun.CryptoHasher("sha256").update(data).digest("hex").slice(0, 8)
}

export function assetName(file: string, hash: string): string {
  const extension = extname(file)
  return `${basename(file, extension)}-${hash}${extension}`
}

export function assetsPath(hamur: HamurContext): string {
  const dir = hamur.options.app.buildAssetsDir.replace(/^\/*/, "").replace(/\/*$/, "")
  return dir ? `${dir}/` : ""
}

/** `<baseURL><app.buildAssetsDir>`, or `undefined` when the directory is the root, where any file could be. */
export function assetsBase(hamur: HamurContext): string | undefined {
  const { baseURL, buildAssetsDir } = hamur.options.app
  return assetsPath(hamur) ? publicPathOf(baseURL, buildAssetsDir) : undefined
}

/** The prefix of every URL under `app.buildAssetsDir`: the CDN URL in a build that has one, else `app.baseURL`. */
export function publicPath(hamur: HamurContext): string {
  const { app, dev } = hamur.options
  return publicPathOf((!dev && app.cdnURL) || app.baseURL, app.buildAssetsDir)
}
