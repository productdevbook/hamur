import { defineLazyHydrationComponent } from "@hamur/adapter-html"

const Counter = defineLazyHydrationComponent("visible", () => import("../components/LazyCounter.ts"))
const Never = defineLazyHydrationComponent("never", () => import("../components/LazyNever.ts"))

export default function K69Lazy(): string {
  return `<main><h1>K69 lazy</h1><p>hydrated-calls: 0</p><div style="height:3000px"></div>${Counter({ start: 2 })}${Never({})}</main>`
}
