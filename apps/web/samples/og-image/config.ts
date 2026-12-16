import { defineConfig } from "hamur"
import ogImage from "@hamur/og-image"

export default defineConfig(() => ({
  use: [
    ogImage({
      template: "Post",
      fonts: ["Inter:400", "Inter:700"],
      runtime: { bun: true },
    }),
  ],
  site: { url: "https://example.com", name: "Example" },
}))
