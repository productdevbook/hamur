import { defineIsland } from "@hamur/adapter-html"
import { go } from "#server"

export default defineIsland<{ label: string }>({
  render: ({ label }) => `<button type="button" id="go">${label}</button>`,
  hydrate(el) {
    const button = el.querySelector("button")!
    const click = () => void go().catch(() => {})
    button.addEventListener("click", click)
    return () => button.removeEventListener("click", click)
  },
})
