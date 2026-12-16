import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  ssr: false,
  preset: "static",
  app: { history: "hash", routeDiscovery: "initial" },
  build: { clientBundle: "inline" },
}))
