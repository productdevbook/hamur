import { defineIsland } from "@hamur/adapter-html"

export default defineIsland({
  render: () => `<p id="broken">Html broken</p>`,
  hydrate() {
    throw new Error("Broken html island")
  },
})
