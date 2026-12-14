import { defineIsland } from "@hamur/adapter-html"

export default defineIsland<{ target: string }>({
  render: () => "",
  hydrate(el, { target }) {
    el.ownerDocument.getElementById(target)!.textContent = "attached"
  },
})
