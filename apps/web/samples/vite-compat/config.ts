import { defineConfig } from "hamur"
import { fromVite, type VitePluginLike } from "@hamur/vite-compat"

const buildInfo: VitePluginLike = {
  name: "build-info",
  resolveId: { filter: { id: /^virtual:build-info$/ }, handler: (id: string) => `\0${id}` },
  load: (id: string) =>
    id === "\0virtual:build-info" ? `export default ${JSON.stringify({ builtAt: new Date().toISOString() })};` : null,
}

const markdown: VitePluginLike = {
  name: "markdown",
  transform: {
    filter: { id: /\.md$/ },
    handler: (code: string) => `export default ${JSON.stringify(code)};`,
  },
}

export default defineConfig(() => ({
  framework: "react",
  use: [fromVite([buildInfo, markdown])],
}))
