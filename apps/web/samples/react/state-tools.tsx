import { useApp, useState } from "@hamur/adapter-react"
import { clearState } from "hamur/app"

export default function Cart() {
  const app = useApp()
  const [items] = useState<string[]>("cart", () => [])
  return (
    <button type="button" onClick={() => clearState(app, "cart")}>
      Remove {items.length} items
    </button>
  )
}
