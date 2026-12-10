import { Island } from "@hamur/adapter-react"
import Pager from "#app/islands/preact/Pager"

export default function Prevented() {
  return (
    <main>
      <h1>Prevented</h1>
      <Island component={Pager} props={{}} />
      <p id="end" style={{ marginTop: 3000 }}>
        End
      </p>
    </main>
  )
}
