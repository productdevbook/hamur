import { defineIsland } from "@hamur/adapter-html"

export default defineIsland<{ start: number }>({
  render: ({ start }) => `<button type="button" id="k70-counter">K70 counter ${start}</button>`,
  hydrate(el, { start }) {
    const button = el.querySelector("button")!
    let count = start
    const click = () => void (button.textContent = `K70 counter ${++count}`)
    button.addEventListener("click", click)
    return () => button.removeEventListener("click", click)
  },
})
