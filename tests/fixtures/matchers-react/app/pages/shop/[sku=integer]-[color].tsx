import { useRoute } from "@hamur/adapter-react"

export default function SkuItem() {
  const route = useRoute()
  const { params } = route
  return (
    <main>
      <h1>{`Sku ${String(params.sku)} in ${String(params.color)}`}</h1>
      <p>{`Route ${route.name}`}</p>
    </main>
  )
}
