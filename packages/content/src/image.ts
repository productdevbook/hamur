import type { ImageMeta } from "hamur"
import type { StandardSchemaV1 } from "hamur/server"

/** What `image()` outputs: an `ImageMeta` of `hamur` without `animated`. */
export interface ContentImage {
  src: string
  width: number
  height: number
  format: ImageMeta["format"]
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

async function readImage(value: unknown): Promise<StandardSchemaV1.Result<ContentImage>> {
  if (typeof value !== "string" || value === "") return { issues: [{ message: "expected an image path" }] }
  if (URLISH.test(value))
    return { issues: [{ message: `${value} is not a relative path; image() reads files next to the entry` }] }
  const scope = ((globalThis as Record<symbol, unknown>)[IMAGE_SCOPE] as ScopeStore | undefined)?.getStore()
  if (!scope) return { issues: [{ message: "image() runs at build only" }] }
  const result = await scope.resolve(value)
  return typeof result === "string" ? { issues: [{ message: result }] } : { value: result }
}

interface ZodPayload {
  value: unknown
  issues: unknown[]
}

/** What Zod 4 reads of an element of `z.object`, `z.optional` or `z.array`: Zod takes no other Standard Schema there. */
interface ZodElement {
  version: any
  def: any
  deferred: any
  run: any
  parse: any
  traits: Set<string>
  pattern: any
  constr: any
  bag: any
  isst: any
  input: string
  output: ContentImage
}

function zodElement(): ZodElement {
  const run = async (payload: ZodPayload, { async }: { async?: boolean }): Promise<ZodPayload> => {
    // Zod parses synchronously first and starts again at the first promise.
    if (!async) return payload
    const result = await readImage(payload.value)
    if (result.issues)
      payload.issues.push(
        ...result.issues.map(({ message }) => ({ code: "custom", message, input: payload.value, path: [] })),
      )
    else payload.value = result.value
    return payload
  }
  const element = {
    version: { major: 4, minor: 0, patch: 0 },
    def: { type: "custom" },
    traits: new Set(["$ZodType"]),
    bag: {},
    run,
    parse: run,
    toJSONSchema: () => ({
      type: "object",
      properties: {
        src: { type: "string" },
        width: { type: "number" },
        height: { type: "number" },
        format: { type: "string" },
      },
      required: ["src", "width", "height", "format"],
    }),
  }
  return element as unknown as ZodElement
}

/** A relative path in frontmatter or data, resolved against the entry file, as `{ src, width, height, format }` of the emitted image. */
export function image(): StandardSchemaV1<unknown, ContentImage> & { _zod: ZodElement } {
  return { "~standard": { version: 1, vendor: "hamur", validate: readImage }, _zod: zodElement() }
}
