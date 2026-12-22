import { Island, Link } from "@hamur/adapter-react"
import SolidHolder from "#app/islands/solid/Holder"
import VueShared from "#app/islands/vue/SharedCount"

export default function SolidNested() {
  return (
    <main>
      <h1>Solid nested</h1>
      <Island component={SolidHolder}>
        <Island component={VueShared} />
      </Island>
      <Link to="/second">Second</Link>
    </main>
  )
}
