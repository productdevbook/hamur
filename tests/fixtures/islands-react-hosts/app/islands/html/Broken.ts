import { defineIsland } from "@hamur/adapter-html"

export default defineIsland({
  render: () => `<p id="html-broken">Html broken</p>`,
  hydrate() {
    throw new Error("Broken html island")
  },
})
