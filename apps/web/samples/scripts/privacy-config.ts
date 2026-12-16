import { defineConfig } from "hamur"
import scripts from "@hamur/scripts"

export default defineConfig(() => ({
  framework: "react",
  use: [
    scripts({
      registry: { googleAnalytics: [{ id: "G-ABCDEF1234" }, { privacy: { language: false } }] },
      bundle: ["googleAnalytics"],
      privacy: { ip: true, userAgent: true },
    }),
  ],
}))
