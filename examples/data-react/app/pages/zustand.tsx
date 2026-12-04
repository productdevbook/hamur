import { useApp } from "@hamur/adapter-react"
import { useStore } from "zustand"

export default function Cart() {
  const { cart } = useApp()
  const items = useStore(cart, (state) => state.items)
  const servedAt = useStore(cart, (state) => state.servedAt)

  return (
    <main>
      <h1>zustand</h1>
      <p>Served at {servedAt}</p>
      <ul>
        {items.map((item, at) => (
          <li key={at}>{item}</li>
        ))}
      </ul>
      <button onClick={() => cart.getState().add(`Item ${items.length + 1}`)}>Add</button>
    </main>
  )
}
