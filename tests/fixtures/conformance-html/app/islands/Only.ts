import { defineIsland } from "@hamur/adapter-html"

export default defineIsland<Record<string, never>>({
  render: () => `<button type="button" id="k70-only">K70 only 0</button>`,
  hydrate(el) {
    const button = el.querySelector("button")!
    let count = 0
    const click = () => void (button.textContent = `K70 only ${++count}`)
    button.addEventListener("click", click)
    return () => button.removeEventListener("click", click)
  },
})
