import { Await, ServerIsland, read, useData } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { getProduct, getStock } from "#server"

export const meta = { rules: { prerender: "shell" } } satisfies PageMeta
export const reads = {
  product: read(getProduct, { id: "lamp" }),
  stock: read(getStock, { id: "lamp" }, { lazy: true }),
}

export default function Product() {
  const { product, stock } = useData(reads)
  return (
    <main>
      <h1>{product.name}</h1>
      <Await resolve={stock} fallback={<p>Checking stock</p>}>
        {({ left }) => <p>{`${left} left`}</p>}
      </Await>
      <ServerIsland name="Cart" fallback={<p>Loading your cart</p>} />
    </main>
  )
}
