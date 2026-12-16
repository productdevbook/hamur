import { defineModule } from "hamur/kit"
import sitemap from "./sitemap.ts"

export default defineModule<{ title: string; limit: number }>({
  meta: { name: "feed" },
  defaults: { limit: 20 },
  use: [sitemap({ changefreq: "daily" })],
  setup() {},
})
