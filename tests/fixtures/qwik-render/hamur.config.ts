import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "qwik",
  preset: "bun",
  server: { csp: { mode: "nonce" } },
}))
