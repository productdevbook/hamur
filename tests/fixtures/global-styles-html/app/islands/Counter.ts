import { defineIsland } from "@hamur/adapter-html"

export default defineIsland({
  render: () => `<button type="button">0</button>`,
  hydrate(el) {
    const button = el.querySelector("button")!
    let count = 0
    const click = () => void (button.textContent = `${++count}`)
    button.addEventListener("click", click)
    return () => button.removeEventListener("click", click)
  },
})
