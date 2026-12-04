import type { Alpine } from "alpinejs"

export default (Alpine: Alpine) => {
  Alpine.magic("greeting", () => "Hello from the entrypoint")
}
