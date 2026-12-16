import { defineConfig } from "hamur"
import remarkTodos from "./remark-todos.ts"

export default defineConfig(() => ({
  framework: "html",
  site: { url: "https://example.com" },
  markdown: {
    toc: { depth: [2, 3] },
    headingLinks: "prepend",
    externalLinks: {},
    wordsPerMinute: 220,
    remarkPlugins: [remarkTodos],
    highlight: { theme: { light: "github-light", dark: "github-dark" } },
  },
}))
