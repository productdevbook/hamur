import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "preact",
  buildDir: "generated",
  runtimeConfig: {
    secret: "",
    apiSecret: "",
    retries: 3,
    public: { apiBase: "/api", features: ["search"], theme: { color: "dark" }, title: "Typed" },
  },
}))
