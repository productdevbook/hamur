import { useRoute } from "@hamur/adapter-react"

export default function SlugItem() {
  const route = useRoute()
  const { params } = route
  return (
    <main>
      <h1>{`Slug item ${String(params.slug)}`}</h1>
      <p>{`Route ${route.name}`}</p>
    </main>
  )
}
