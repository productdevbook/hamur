import { defineConfig } from "hamur"

export default defineConfig({
  framework: "react",
  preset: "static",
  islands: true,
  routeRules: {
    "/legal/**": { scripts: false },
  },
})
