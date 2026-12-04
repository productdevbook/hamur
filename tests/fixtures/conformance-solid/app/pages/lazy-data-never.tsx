import { defineLazyHydrationComponent } from "@hamur/adapter-solid"

const Data = defineLazyHydrationComponent("never", () => import("../components/LazyData"))

export default function LazyDataNeverPage() {
  return (
    <main>
      <h1>Lazy data never</h1>
      <Data />
    </main>
  )
}
