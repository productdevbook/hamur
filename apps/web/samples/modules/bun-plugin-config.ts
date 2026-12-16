import type { BunPlugin } from "bun"
import { defineConfig } from "hamur"

const stage: BunPlugin = {
  name: "stage",
  setup(builder) {
    builder.onResolve({ filter: /^stage$/ }, (args) => ({ path: args.path, namespace: "stage" }))
    builder.onLoad({ filter: /.*/, namespace: "stage" }, () => ({
      contents: `export default ${JSON.stringify(process.env.STAGE ?? "local")};`,
      loader: "js",
    }))
  },
}

export default defineConfig(() => ({
  framework: "react",
  build: { plugins: [stage] },
}))
