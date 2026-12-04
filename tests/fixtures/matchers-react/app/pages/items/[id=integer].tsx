import { useRoute } from "@hamur/adapter-react"

export default function IntegerItem() {
  const route = useRoute()
  const { params } = route
  return (
    <main>
      <h1>{`Integer item ${String(params.id)}`}</h1>
      <p>{`Route ${route.name}`}</p>
    </main>
  )
}
