import { defineConfig } from "hamur"
import seo from "@hamur/seo"

export default defineConfig(() => ({
  use: [
    seo({
      linkChecker: {
        failOnError: true,
        external: false,
        report: ["markdown"],
        exclude: ["/legacy/**"],
        rules: { "trailing-slash": false, uppercase: "error" },
      },
    }),
  ],
  site: { url: "https://example.com" },
}))
