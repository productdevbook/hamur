import { useRoute } from "@hamur/adapter-react"

export default function ShopItem() {
  const route = useRoute()
  const { params } = route
  return (
    <main>
      <h1>{`Shop item ${String(params.name)}`}</h1>
      <p>{`Route ${route.name}`}</p>
    </main>
  )
}
