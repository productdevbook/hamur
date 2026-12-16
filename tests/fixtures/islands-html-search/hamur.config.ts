import content from "@hamur/content"

export default {
  framework: "html",
  islands: true,
  use: [content({ search: { collections: ["docs"] } })],
}
