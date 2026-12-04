import type { Alpine } from "alpinejs"

export default (Alpine: Alpine) => {
  Alpine.store("theme", { dark: false })
  Alpine.magic("greeting", () => "Hello")
}
