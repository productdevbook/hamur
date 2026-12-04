import { defineLazyHydrationComponent } from "@hamur/adapter-preact"

const Data = defineLazyHydrationComponent("visible", () => import("../components/LazyData"))

export default function LazyDataVisiblePage() {
  return (
    <main>
      <h1>Lazy data visible</h1>
      <Data />
    </main>
  )
}
