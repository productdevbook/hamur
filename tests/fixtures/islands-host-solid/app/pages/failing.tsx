import { Island } from "@hamur/adapter-solid"
import { createSignal } from "solid-js"
import Counter from "#app/islands/react/Counter"
import ReactBroken from "#app/islands/react/Broken"
import PreactBroken from "#app/islands/preact/Broken"

export default function Failing() {
  const [count, setCount] = createSignal(0)
  return (
    <main>
      <h1>Failing</h1>
      <button type="button" id="page-counter" onClick={() => setCount(count() + 1)}>
        {`Page ${count()}`}
      </button>
      <Island component={Counter} props={{ start: 1, label: "React" }} />
      <Island component={ReactBroken} props={{}} />
      <Island component={PreactBroken} props={{}} />
    </main>
  )
}
