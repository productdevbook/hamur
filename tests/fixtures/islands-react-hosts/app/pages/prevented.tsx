import { Island } from "@hamur/adapter-react"
import Pager from "#app/islands/preact/Pager"

export default function Prevented() {
  return (
    <main>
      <h1>Prevented</h1>
      <Island component={Pager} props={{}} />
    </main>
  )
}
