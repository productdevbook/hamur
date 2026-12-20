import { defineIsland } from "@hamur/adapter-html"

export default defineIsland<{ label: string }>({
  render: ({ label }) => `<button type="button" id="counter">${label} 0</button>`,
  hydrate(el, { label }) {
    const button = el.querySelector("button")!
    let count = 0
    const click = () => void (button.textContent = `${label} ${++count}`)
    button.addEventListener("click", click)
    return () => button.removeEventListener("click", click)
  },
})
