import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: {
    update: { pollInterval: 600_000, reloadOnNavigate: true },
    chunkErrors: "reload",
    restoreState: false,
  },
  skewProtection: { keep: 2 },
}))
