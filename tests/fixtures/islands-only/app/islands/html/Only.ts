import { defineIsland } from "@hamur/adapter-html"

export default defineIsland<{ start: number }>({
  render: ({ start }) =>
    `<button type="button" id="only-html" data-marker="marker-only-html">Only html ${start}</button>`,
  hydrate(el, { start }) {
    const button = el.querySelector("button")!
    let count = start
    const click = () => void (button.textContent = `Only html ${++count}`)
    button.addEventListener("click", click)
    return () => button.removeEventListener("click", click)
  },
})
