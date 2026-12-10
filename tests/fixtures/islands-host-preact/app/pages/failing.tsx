import { Island } from "@hamur/adapter-preact"
import { useState } from "preact/hooks"
import Counter from "#app/islands/react/Counter"
import ReactBroken from "#app/islands/react/Broken"
import SolidBroken from "#app/islands/solid/Broken"

export default function Failing() {
  const [count, setCount] = useState(0)
  return (
    <main>
      <h1>Failing</h1>
      <button type="button" id="page-counter" onClick={() => setCount(count + 1)}>
        {`Page ${count}`}
      </button>
      <Island component={Counter} props={{ start: 1, label: "React" }} />
      <Island component={ReactBroken} props={{}} />
      <Island component={SolidBroken} props={{}} />
    </main>
  )
}
