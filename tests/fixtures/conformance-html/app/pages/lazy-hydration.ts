import { defineLazyHydrationComponent } from "@hamur/adapter-html"

const Counter = defineLazyHydrationComponent("interaction", () => import("../components/LazyCounter.ts"))
const Never = defineLazyHydrationComponent("never", () => import("../components/LazyNever.ts"))

export default function LazyHydrationPage(): string {
  return `<main><h1>Lazy hydration</h1><p>hydrated-calls: 0</p>${Counter({ start: 2 })}${Never({})}</main>`
}
