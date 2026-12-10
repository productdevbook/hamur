import { Island } from "@hamur/adapter-solid"
import First from "#app/islands/react/Counter"
import Second from "#app/islands/preact/Counter"

export default function Home() {
  return (
    <main>
      <h1>Solid host</h1>
      <Island component={First} props={{ start: 1, label: "React" }} />
      <Island component={Second} props={{ start: 2, label: "Preact" }} />
    </main>
  )
}
