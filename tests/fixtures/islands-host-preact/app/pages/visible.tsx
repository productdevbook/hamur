import { Island } from "@hamur/adapter-preact"
import First from "#app/islands/react/Counter"

export default function Visible() {
  return (
    <main>
      <h1>Visible</h1>
      <div style={{ height: "300vh" }} />
      <Island component={First} props={{ start: 21, label: "React" }} on="visible" />
    </main>
  )
}
