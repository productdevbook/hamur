import { defineIsland } from "@hamur/adapter-html"

export default defineIsland<{ start: number; label: string }>({
  render: ({ start, label }) =>
    `<!----><button type="button" id="html-commented">${label} ${start}</button><!--commented-end-->`,
  hydrate(el, { start, label }) {
    const button = el.querySelector("button")!
    let count = start
    const click = () => void (button.textContent = `${label} ${++count}`)
    button.addEventListener("click", click)
    return () => button.removeEventListener("click", click)
  },
})
