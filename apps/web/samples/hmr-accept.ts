import { label } from "./hmr-label.ts"

export function paint(root: HTMLElement): void {
  root.textContent = label()
}

if (import.meta.hot) {
  import.meta.hot.accept("./hmr-label.ts", (updated) => {
    if (updated) document.body.dataset.label = updated.label()
  })
}
