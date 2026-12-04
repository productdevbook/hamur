import type { BunPlugin } from "bun"
import { addBunPlugin, defineModule } from "hamur/kit"

const glsl: BunPlugin = {
  name: "glsl-text",
  setup(builder) {
    builder.onResolve({ filter: /\.glsl$/ }, ({ path, resolveDir }) => ({ path: Bun.resolveSync(path, resolveDir) }))
    builder.onLoad({ filter: /\.glsl$/ }, async ({ path }) => ({
      contents: await Bun.file(path).text(),
      loader: "text",
    }))
  },
}

export default defineModule({
  meta: { name: "glsl" },
  setup() {
    addBunPlugin(glsl, { server: false, exclude: /node_modules/ })
    addBunPlugin(
      { name: "build-only-report", setup: (builder) => void builder.onEnd(() => undefined) },
      { apply: "build" },
    )
  },
})
