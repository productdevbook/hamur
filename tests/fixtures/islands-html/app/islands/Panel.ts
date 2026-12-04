import { defineIsland, island } from "@hamur/adapter-html"
import Counter from "./Counter.ts"

export default defineIsland<{ where: string }>({
  render: ({ where }) =>
    `<section><p id="where">${where}</p>${island(Counter, { start: 5, label: "Inner" })}</section>`,
  hydrate: () => {},
})
