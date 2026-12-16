import { defineConfig } from "hamur"
import content from "@hamur/content"

export default defineConfig(() => ({
  framework: "html",
  use: [
    content({
      raw: true,
      llms: { title: "Docs", description: "The docs.", sections: [{ title: "Pages", collection: "docs" }] },
    }),
  ],
  site: { url: "https://example.com" },
}))
