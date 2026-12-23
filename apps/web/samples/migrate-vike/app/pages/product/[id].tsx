import { param, read, useData, useRoute } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { getProduct, listProductParams } from "#server"

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listProductParams
export const reads = { product: read(getProduct, { id: param("id") }) }

export default function Product() {
  const { product } = useData(reads)
  const { params, query } = useRoute()
  return (
    <h1>
      {product.name} ({params.id}, {String(query.ref ?? "")})
    </h1>
  )
}
