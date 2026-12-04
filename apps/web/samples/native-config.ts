import { defineConfig } from "hamur"

export default defineConfig({
  framework: "react",
  ssr: false,
  prerender: { routes: ["/", "/settings"] },
  runtimeConfig: { public: { apiBase: "https://api.example.com" } },
  $development: { runtimeConfig: { public: { apiBase: "http://localhost:4000" } } },
})
