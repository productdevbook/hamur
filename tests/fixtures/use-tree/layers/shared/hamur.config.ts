import { defineConfig } from "hamur"
import auth from "../../modules/auth.ts"
import sitemap from "../../modules/sitemap.ts"

export default defineConfig(() => ({
  use: [auth({ providers: ["github"] }), sitemap({ exclude: ["/admin/**"] })],
  runtimeConfig: { public: { shared: true } },
}))
