import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: { "/_hamur/components/**": { swr: 60, bodyLimit: 4096 } },
}))
