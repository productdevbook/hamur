import { defineConfig } from "hamur"
import content from "@hamur/content"

export default defineConfig(() => ({
  framework: "html",
  use: [
    content({
      clientQuery: "local",
      chunkSize: 500,
      csv: { delimiter: ";", header: true },
      search: { collections: ["docs"] },
      prerender: true,
      raw: true,
      llms: {
        title: "Example docs",
        description: "Guides for Example.",
        sections: [
          { title: "Guides", collection: "docs", where: { field: "navigation", operator: "<>", value: false } },
        ],
      },
      api: { rest: true, graphql: false },
    }),
  ],
  site: { url: "https://example.com" },
}))
