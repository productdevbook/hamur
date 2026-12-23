import { read, useData } from "@hamur/adapter-react"
import { getProduct } from "#server"

export const reads = { product: read(getProduct, { id: "lamp" }) }

export default function Product() {
  const { product } = useData(reads)
  return (
    <main>
      <h1>{product.name}</h1>
      <p>{`$${product.price}`}</p>
    </main>
  )
}
