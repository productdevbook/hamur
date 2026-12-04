import { useRoute } from "@hamur/adapter-react"

export const meta = { alias: ["/a", "/b"] }

export default function Aliased() {
  const route = useRoute()
  return (
    <main>
      <h1>Aliased page</h1>
      <p id="route">{route.name}</p>
    </main>
  )
}
