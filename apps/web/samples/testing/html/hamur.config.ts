import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  runtimeConfig: { public: { site: "Testing sample" } },
}))
