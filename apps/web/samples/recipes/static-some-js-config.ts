import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  preset: "static",
  app: { hydrate: "islands" },
  routeRules: {
    "/legal/**": { scripts: false },
  },
}))
