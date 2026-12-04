import { defineConfig } from "hamur"

export default defineConfig({
  framework: "react",
  app: { baseURL: "/" },
  $env: {
    pages: { app: { baseURL: "/my-repo/" } },
  },
})
