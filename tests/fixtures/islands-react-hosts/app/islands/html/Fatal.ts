import { defineIsland } from "@hamur/adapter-html"
import { createError } from "hamur/app"

export default defineIsland({
  render: () => `<p id="html-fatal">Html fatal</p>`,
  hydrate() {
    throw createError({ status: 500, message: "Fatal island", fatal: true })
  },
})
