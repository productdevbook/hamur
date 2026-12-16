import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: { head: { script: [{ src: "/es-module-shims.js", async: "" }] } },
}))
