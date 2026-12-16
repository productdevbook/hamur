import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: { "/tenants/**": { swr: 60 } },
}))
