export default function hover(load: () => Promise<void>, _options: unknown, el: Element): void {
  el.addEventListener("mouseenter", () => void load(), { once: true })
}
