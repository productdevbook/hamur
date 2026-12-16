import { defineConfig } from "hamur"
import seo from "@hamur/seo"
import base from "./layers/base/hamur.config.ts"
import theme from "./layers/theme/hamur.config.ts"

export default defineConfig(({ dev, test }) => ({
  framework: "html",
  use: [base(), theme(), seo({ robots: false })],
  site: { url: "https://example.com" },
  ...(!dev && !test ? { app: { scripts: false } } : {}),
  ...(dev && !test ? { app: { baseURL: "/dev/" } } : {}),
}))
