import { defineIsland } from "@hamur/adapter-html"

export default defineIsland<{ start: number }>({
  render: ({ start }) =>
    `<button type="button" id="shown-html" data-marker="marker-shown-html">Shown html ${start}</button>`,
  hydrate(el, { start }) {
    const button = el.querySelector("button")!
    let count = start
    const click = () => void (button.textContent = `Shown html ${++count}`)
    button.addEventListener("click", click)
    return () => button.removeEventListener("click", click)
  },
})
