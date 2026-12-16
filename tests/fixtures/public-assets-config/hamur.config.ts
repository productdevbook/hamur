import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "bun",
  publicAssets: [{ dir: "assets/img", baseURL: "/images/", maxAge: 31536000 }],
}))
