import { useState } from "@hamur/adapter-solid"
import { createSignal, onCleanup, onSettled } from "solid-js"
import { record, store } from "../../lib/store.ts"

export default function SharedCount() {
  const [count, setCount] = useState("count", 0)
  const [stored, setStored] = createSignal(store.get())
  onSettled(() => {
    record("__mounted", "solid")
    return store.subscribe((value) => setStored(value))
  })
  onCleanup(() => record("__cleanups", "solid"))
  return (
    <div>
      <button
        type="button"
        id="solid-shared"
        onClick={() => {
          setCount((value) => value + 1)
          store.add()
        }}
      >
        {`Solid ${count()} ${stored()}`}
      </button>
    </div>
  )
}
