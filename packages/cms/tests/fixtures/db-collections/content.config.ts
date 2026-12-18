export default {
  collections: {
    docs: { type: "page", store: "db" },
    blog: { type: "page", source: "blog/*.md" },
  },
}
