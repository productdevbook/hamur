import { defineConfig } from "hamur"

export default defineConfig(({ mode }) => ({
  framework: "react",
  app: { baseURL: mode === "pages" ? "/my-repo/" : "/" },
}))
