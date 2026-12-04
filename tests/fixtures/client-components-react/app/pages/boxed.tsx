import { ClientOnly } from "@hamur/adapter-react"
import ClientMap from "../components/Map.client.tsx"

export default function Boxed() {
  return (
    <main>
      <h1>Boxed</h1>
      <ClientOnly fallback={<p>map-fallback</p>}>
        <ClientMap />
      </ClientOnly>
    </main>
  )
}
