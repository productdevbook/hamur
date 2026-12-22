import { Await, ServerIsland, useData, read } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"

const getProduct = () => ({ name: "Lamp" })

const getStock = (): Promise<number> => new Promise((resolve) => setTimeout(() => resolve(12), 300))

export const reads = { product: read(getProduct), stock: read(getStock, undefined, { lazy: true }) }

export const meta = { rules: { prerender: "shell" } } satisfies PageMeta

export default function Shell() {
  const { product, stock } = useData(reads)
  return (
    <main>
      <h1>{product.name}</h1>
      <Await resolve={stock} fallback={<p>Checking stock</p>}>
        {(left) => <p>{`${left} left`}</p>}
      </Await>
      <ServerIsland name="Cart" fallback={<p>Loading your cart</p>} />
    </main>
  )
}
