import { defineConfig } from "hamur"
import seo from "@hamur/seo"
import base from "@acme/base"
import theme from "./layers/theme/hamur.config.ts"

export default defineConfig(() => ({
  framework: "html",
  use: [theme(), base(), seo({ robots: { groups: [{ userAgent: "*", disallow: ["/"] }] } })],
}))
