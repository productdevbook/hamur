import { defineConfig } from "hamur"
import content from "@hamur/content"

export default defineConfig({
  framework: "html",
  modules: [content],
  content: { search: { collections: ["blog", "docs"] }, api: { rest: true, graphql: true } },
  server: { openapi: true, graphql: true },
  hooks: {
    "content:file:afterParse": ({ entry, collection }) => {
      if (collection === "notes")
        entry.readingTime = Math.max(1, Math.ceil(String(entry.text).split(/\s+/).length / 200))
    },
    "markdown:highlight": ({ code, language }: { code: string; language: string }) =>
      language === "hooked" ? ["span", { class: "hooked" }, code] : undefined,
  },
})
