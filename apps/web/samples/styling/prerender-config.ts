import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "static",
  prerender: { format: "file", workers: "auto" },
  build: { minifyHtml: true },
}))
