import { defineConfig } from "hamur"

export default defineConfig(({ dev }) => ({
  framework: "react",
  ssr: false,
  prerender: { routes: ["/", "/settings"] },
  runtimeConfig: { public: { apiBase: dev ? "http://localhost:4000" : "https://api.example.com" } },
}))
