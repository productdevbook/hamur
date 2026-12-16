import content from "@hamur/content"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  islands: true,
  use: [content({ search: { collections: ["docs"] } })],
}))
