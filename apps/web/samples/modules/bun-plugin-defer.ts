import { basename } from "node:path"
import type { BunPlugin } from "bun"

const loaded: string[] = []

export const stats: BunPlugin = {
  name: "stats",
  setup(builder) {
    builder.onLoad({ filter: /\.ts$/ }, ({ path }) => {
      loaded.push(basename(path))
      return undefined
    })
    builder.onLoad({ filter: /stats\.json$/ }, async ({ defer }) => {
      await defer()
      return { contents: JSON.stringify([...loaded].sort()), loader: "json" }
    })
  },
}
