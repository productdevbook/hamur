import { defineConfig } from "hamur"

export default defineConfig(({ dev }) => ({
  framework: "html",
  ...(dev ? { routeRules: { "/backend/**": { proxy: "http://127.0.0.1:8080/**" } } } : {}),
}))
