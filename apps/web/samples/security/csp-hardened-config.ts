import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  build: { sri: "sha384" },
  server: {
    csp: { mode: "hash", trustedTypes: { policies: ["dompurify"] }, reportOnly: true },
  },
}))
