import { defineConfig } from "hamur"
import seo from "@hamur/seo"
import base from "./layers/base/hamur.config.ts"
import theme from "./layers/theme/hamur.config.ts"

export default defineConfig(({ mode }) => ({
  framework: "html",
  use: [base(), theme(), seo({ robots: false })],
  site: { url: "https://example.com" },
  ...(mode === "production" ? { app: { scripts: false } } : {}),
}))
