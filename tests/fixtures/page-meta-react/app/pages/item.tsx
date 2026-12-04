import { useRoute } from "@hamur/adapter-react"

export const meta = { path: "/p/:id" }

export default function Item() {
  const route = useRoute()
  return (
    <main>
      <h1>Item {route.params.id}</h1>
      <p id="route">{route.name}</p>
    </main>
  )
}
