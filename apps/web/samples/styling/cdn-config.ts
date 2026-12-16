import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: { cdnURL: "https://cdn.example.com/" },
  server: { csp: {} },
}))
