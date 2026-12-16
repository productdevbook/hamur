import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: {
    "/feed": { stream: true },
    "/blog/**": { swr: 600 },
  },
}))
