import { Island } from "@hamur/adapter-preact"
import First from "#app/islands/react/Counter"
import Second from "#app/islands/solid/Counter"

export default function Home() {
  return (
    <main>
      <h1>Preact host</h1>
      <Island component={First} props={{ start: 1, label: "React" }} />
      <Island component={Second} props={{ start: 2, label: "Solid" }} />
    </main>
  )
}
