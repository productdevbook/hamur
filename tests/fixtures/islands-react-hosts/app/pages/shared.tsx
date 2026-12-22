import { Island, Link } from "@hamur/adapter-react"
import SolidShared from "#app/islands/solid/SharedCount"
import VueShared from "#app/islands/vue/SharedCount"

export default function Shared() {
  return (
    <main>
      <h1>Shared</h1>
      <Island component={SolidShared} />
      <Island component={VueShared} />
      <Link to="/second">Second</Link>
    </main>
  )
}
