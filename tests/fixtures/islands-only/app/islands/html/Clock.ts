import { defineIsland } from "@hamur/adapter-html"

export default defineIsland<{ start: number }>({
  render: ({ start }) => `<span id="clock">Clock ${start}</span>`,
  hydrate() {},
})
