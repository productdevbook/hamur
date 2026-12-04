import { defineIsland } from "@hamur/adapter-html"

export function buttonIsland(id: string) {
  return defineIsland<{ start?: number; label: string }>({
    render: ({ start = 0, label }) => `<button type="button" id="${id}">${label} ${start}</button>`,
    hydrate(el, { start = 0, label }) {
      const button = el.querySelector("button")!
      let count = start
      const click = () => void (button.textContent = `${label} ${++count}`)
      button.addEventListener("click", click)
      return () => button.removeEventListener("click", click)
    },
  })
}
