import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: {
    "/admin/**": { basicAuth: { username: "admin", password: env("ADMIN_PASSWORD") } },
  },
}))
