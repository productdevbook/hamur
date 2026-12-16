import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: { baseURL: "/", buildAssetsDir: "/_front/" },
  routeRules: {
    "/docs/**": { proxy: `${process.env.DOCS_ORIGIN ?? "http://127.0.0.1:3001"}/docs/**` },
  },
}))
