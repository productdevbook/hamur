import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: {
    "/docs/**": { proxy: `${env("DOCS_URL")}/docs/**` },
    "/install.sh": { redirect: { to: `${env("DOCS_URL")}/install.sh`, status: 302 } },
  },
}))
