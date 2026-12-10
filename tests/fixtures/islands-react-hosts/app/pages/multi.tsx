import { Island } from "@hamur/adapter-react"
import { Tally } from "@acme/multi-kit/react/Tally"
import MultiTally from "#app/islands/solid/MultiTally"

export default function Multi() {
  return (
    <main>
      <Tally start={1} />
      <Island component={MultiTally} props={{ start: 2 }} />
    </main>
  )
}
