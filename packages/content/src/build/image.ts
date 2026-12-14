import { AsyncLocalStorage } from "node:async_hooks"
import { mkdirSync, rmSync } from "node:fs"
import { basename, dirname, extname, join, resolve } from "node:path"
import { addPublicAssets, DiagnosticError, readImageMeta, type HamurContext } from "hamur/kit"
import { IMAGE_SCOPE, type ImageScope } from "../image.ts"

export interface ImageOutput {
  /** Where the emitted files are written. */
  dir: string
  /** The URL prefix of `dir`, with `app.baseURL`. */
  url: string
}

export interface EntryImages extends ImageScope {
  used: boolean
}

const storage = new AsyncLocalStorage<ImageScope>()
;(globalThis as Record<symbol, unknown>)[IMAGE_SCOPE] = storage

export const withImages = <T>(scope: ImageScope, run: () => Promise<T>): Promise<T> => storage.run(scope, run)

/** Serves `<buildDir>/content/images/` below `app.buildAssetsDir` and empties it, so the files of the last build do not ship. */
export function setupImages(hamur: HamurContext): ImageOutput {
  const { buildDir, app } = hamur.options
  const dir = join(buildDir, "content", "images")
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const assets = app.buildAssetsDir.replace(/^\/*/, "").replace(/\/*$/, "")
  const path = `/${assets ? `${assets}/` : ""}content-images/`
  addPublicAssets({ dir, baseURL: path, maxAge: 31536000 })
  return { dir, url: `${app.baseURL.replace(/\/+$/, "")}${path}` }
}

/** The scope of one entry file: reads the image beside it, writes it as `<name>-<8 hex>.<ext>` and reads its size from the header. */
export function entryImages(file: string | undefined, output: ImageOutput | undefined): EntryImages {
  const scope: EntryImages = {
    used: false,
    async resolve(path) {
      scope.used = true
      if (!file) return "image() needs an entry that comes from a file"
      if (!output) return "image() needs the content module"
      const source = resolve(dirname(file), path)
      const input = Bun.file(source)
      if (!(await input.exists())) return `${path} not found`
      const bytes = await input.bytes()
      const extension = extname(source).slice(1).toLowerCase()
      let meta: ReturnType<typeof readImageMeta>
      try {
        meta = readImageMeta(bytes, extension, path)
      } catch (error) {
        return error instanceof DiagnosticError
          ? error.text
          : error instanceof Error
            ? error.message.replace(`${path}: `, "")
            : String(error)
      }
      const name = `${basename(source, extname(source))}-${new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 8)}.${extension}`
      await Bun.write(join(output.dir, name), bytes)
      return { src: `${output.url}${name}`, width: meta.width, height: meta.height, format: meta.format }
    },
  }
  return scope
}
