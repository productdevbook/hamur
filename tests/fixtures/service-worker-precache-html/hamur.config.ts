import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "static",
  app: { manifest: { name: "Precache fixture" } },
  serviceWorker: { generate: "precache" },
}))
