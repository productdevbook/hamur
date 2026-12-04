import type { StandardSchemaV1 } from "hamur/server"

/** What `image()` outputs: an `ImageMeta` of `hamur` without `animated`. */
export interface ContentImage {
  src: string
  width: number
  height: number
  format: string
}

export const IMAGE_SCOPE = Symbol.for("hamur.content.image")

/** What the content build gives `image()` while it validates one entry; `undefined` for a message means the file is read. */
export interface ImageScope {
  resolve(path: string): Promise<ContentImage | string>
}

interface ScopeStore {
  getStore(): ImageScope | undefined
}

const URLISH = /^(?:[a-z][a-z0-9+.-]*:|\/)/i

/** A relative path in frontmatter or data, resolved against the entry file, as `{ src, width, height, format }` of the emitted image. */
export function image(): StandardSchemaV1<unknown, ContentImage> {
  return {
    "~standard": {
      version: 1,
      vendor: "hamur",
      async validate(value) {
        if (typeof value !== "string" || value === "") return { issues: [{ message: "expected an image path" }] }
        if (URLISH.test(value))
          return { issues: [{ message: `${value} is not a relative path; image() reads files next to the entry` }] }
        const scope = ((globalThis as Record<symbol, unknown>)[IMAGE_SCOPE] as ScopeStore | undefined)?.getStore()
        if (!scope) return { issues: [{ message: "image() runs at build only" }] }
        const result = await scope.resolve(value)
        return typeof result === "string" ? { issues: [{ message: result }] } : { value: result }
      },
    },
  }
}
