import { createSignal } from "solid-js"
import { price } from "./parts/format.ts"

export default function Ticker(props: { cents: number }) {
  const [raised, setRaised] = createSignal(0)
  return (
    <button type="button" onClick={() => setRaised(raised() + 1)}>
      {price(props.cents + raised())}
    </button>
  )
}
