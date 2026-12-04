import type { OgImageOptions } from "@hamur/og-image"
import { defineConfig } from "hamur"
import ogImage2 from "@hamur/og-image"

const ogImage = {
  template: "Post",
  fonts: ["Inter:400", "Inter:700"],
  runtime: { bun: true },
} satisfies OgImageOptions

export default defineConfig({
  modules: [ogImage2],
  site: { url: "https://example.com", name: "Example" },
  ogImage,
})
