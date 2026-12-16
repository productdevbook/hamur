import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  server: {
    csp: {
      mode: "auto",
      directives: {
        "img-src": ["'self'", "data:", "https://images.example"],
        "connect-src": ["'self'", "https://api.example"],
        "style-src": ["'self'"],
      },
      report: true,
    },
  },
}))
