import { useRoute } from "@hamur/adapter-react"

export default function UserById() {
  const route = useRoute()
  const { params } = route
  return (
    <main>
      <h1>{`User by id ${String(params.id ?? "none")}`}</h1>
      <p>{`Route ${route.name}`}</p>
    </main>
  )
}
