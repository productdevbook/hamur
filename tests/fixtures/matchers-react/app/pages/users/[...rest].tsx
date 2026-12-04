import { useRoute } from "@hamur/adapter-react"

export default function UserRest() {
  const route = useRoute()
  const { params } = route
  return (
    <main>
      <h1>{`Users rest ${(params.rest as string[]).join("/")}`}</h1>
      <p>{`Route ${route.name}`}</p>
    </main>
  )
}
