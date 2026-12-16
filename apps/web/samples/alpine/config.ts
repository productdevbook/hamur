import { defineConfig } from "hamur"
import alpine from "@hamur/alpine"

export default defineConfig(() => ({
  framework: "html",
  use: [alpine({ entrypoint: "./app/alpine.ts" })],
}))
