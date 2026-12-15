import { relative, resolve, sep } from "node:path"
import { ContentError } from "../error.ts"
import type { ContentLoader } from "../types.ts"
import { DATA_FORMATS, parseDataText } from "./data.ts"
import { HAMUR_E5350 } from "../diagnostics/HAMUR_E5350.ts"
import { HAMUR_E5355 } from "../diagnostics/HAMUR_E5355.ts"
import { HAMUR_E5358 } from "../diagnostics/HAMUR_E5358.ts"
import { HAMUR_E5372 } from "../diagnostics/HAMUR_E5372.ts"

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

/** One data file (yml, yaml, json, json5, toml or csv) below `<rootDir>/content`: an array (an item's `id` field, else its index, is its id) or an object (one entry per key). */
export function file(path: string): ContentLoader {
  return {
    name: "file",
    async load(ctx) {
      const absolute = resolve(ctx.rootDir, "content", path)
      const shown = relative(ctx.rootDir, absolute).split(sep).join("/")
      const dot = absolute.lastIndexOf(".")
      const extension = absolute.slice(dot + 1)
      if (!(DATA_FORMATS as readonly string[]).includes(extension))
        throw new ContentError(HAMUR_E5355, { shown, extension, kind: "a data file", formats: DATA_FORMATS.join(", ") })
      const source = Bun.file(absolute)
      if (!(await source.exists())) throw new ContentError(HAMUR_E5358, { shown })
      const value = parseDataText(
        await ctx.beforeParse({
          id: path.slice(0, -extension.length - 1),
          path: shown,
          extension,
          body: await source.text(),
        }),
        extension,
        shown,
        ctx.csv,
      )
      if (value === null || typeof value !== "object") throw new ContentError(HAMUR_E5372, { shown })
      const items: Array<[string, unknown]> = Array.isArray(value)
        ? value.map((item, index) => [isObject(item) && typeof item.id === "string" ? item.id : String(index), item])
        : Object.entries(value)
      for (const [id, item] of items) {
        if (!isObject(item)) throw new ContentError(HAMUR_E5350, { place: `${shown}: ${id}` })
        const data = Array.isArray(value)
          ? Object.fromEntries(Object.entries(item).filter(([key]) => key !== "id"))
          : item
        ctx.store.set({
          id,
          stem: id,
          file: absolute,
          data,
          digest: ctx.digest(`${shown}\0${id}\0${JSON.stringify(item)}`),
        })
      }
    },
  }
}
