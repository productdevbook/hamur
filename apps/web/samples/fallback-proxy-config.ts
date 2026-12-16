import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  server: { fallbackProxy: "https://old.example.com" },
}))
