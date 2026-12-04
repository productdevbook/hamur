import { onAppReady, useRuntimeHook } from "@hamur/adapter-html"

export default function Checkout(): string {
  useRuntimeHook("page:finish", (route) => console.log(`left ${route.path}`))
  onAppReady(() => void fetch("/api/warm"))
  return `<h1>Checkout</h1>`
}
