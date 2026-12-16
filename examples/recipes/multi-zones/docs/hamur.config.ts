import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: { baseURL: "/docs/", buildAssetsDir: "/_docs/" },
}))
