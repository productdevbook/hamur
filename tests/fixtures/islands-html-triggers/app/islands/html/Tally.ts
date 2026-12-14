import { defineIsland } from "@hamur/adapter-html"

export default defineIsland<{ id: string; label: string }>({
  render: ({ id, label }) => `<button type="button" id="${id}">${label} 0</button>`,
  hydrate(el, { label }) {
    const button = el.querySelector("button")!
    let count = 0
    const click = () => void (button.textContent = `${label} ${++count}`)
    button.addEventListener("click", click)
    button.dataset.live = ""
    return () => button.removeEventListener("click", click)
  },
})
