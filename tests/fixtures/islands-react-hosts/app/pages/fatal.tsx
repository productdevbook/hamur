import { Island } from "@hamur/adapter-react"
import Fatal from "#app/islands/html/Fatal"

export default function FatalPage() {
  return (
    <main>
      <h1>Fatal</h1>
      <Island component={Fatal} props={{}} />
    </main>
  )
}
