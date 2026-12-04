import { ClientOnly } from "@hamur/adapter-react"
import Map from "../components/Map.client"

export default function Place() {
  return (
    <ClientOnly fallback={<p>Loading the map</p>}>
      <Map city="Izmir" />
    </ClientOnly>
  )
}
