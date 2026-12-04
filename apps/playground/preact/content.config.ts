export default {
  collections: {
    docs: { type: "page", source: { include: "**/*.md", cwd: "docs", prefix: "/docs" } },
  },
}
