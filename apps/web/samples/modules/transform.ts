import { addTransform, defineModule } from "hamur/kit"

export default defineModule({
  meta: { name: "markdown-text" },
  setup() {
    addTransform({
      name: "markdown-text",
      filter: { id: /\.md$/ },
      transform: (code) => ({ code: `export default ${JSON.stringify(code)};`, loader: "js" }),
    })
    addTransform({
      name: "build-stamp",
      enforce: "post",
      target: "client",
      filter: { code: /__BUILD_STAMP__/ },
      transform: (code, { dev }) =>
        code.replaceAll("__BUILD_STAMP__", JSON.stringify(dev ? "dev" : new Date().toISOString())),
    })
  },
})
