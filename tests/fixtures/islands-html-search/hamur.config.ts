import content from "@hamur/content"

export default {
  framework: "html",
  islands: true,
  modules: [content],
  content: { search: { collections: ["docs"] } },
}
