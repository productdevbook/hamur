import { callOnce, useApp, useState } from "@hamur/adapter-react"
import { $fetch, clearState } from "hamur/app"

export default function Cart() {
  const app = useApp()
  const [items] = useState<string[]>("cart", () => [])
  void callOnce("cart-visit", () => $fetch("/api/visits", { method: "POST" }))
  return (
    <div>
      <p>{items.join(", ")}</p>
      <button type="button" onClick={() => clearState(app, "cart")}>
        Empty
      </button>
      <button type="button" onClick={() => clearState(app, (key) => key.startsWith("cart"), { reset: false })}>
        Forget
      </button>
    </div>
  )
}
