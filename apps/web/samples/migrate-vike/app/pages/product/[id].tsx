import { useData, useRoute } from "@hamur/adapter-react"

export default function Product() {
  const { product } = useData<{ product: { id: string; name: string } }>()
  const { params, query } = useRoute()
  return (
    <h1>
      {product.name} ({params.id}, {String(query.ref ?? "")})
    </h1>
  )
}
