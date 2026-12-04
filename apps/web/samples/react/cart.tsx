import { useState } from "@hamur/adapter-react"
import { defineState } from "hamur/app"

const cartState = defineState<string[]>("cart", () => [])

export function CartCount() {
  const [items] = useState(cartState)
  return <span>{items.length} in the cart</span>
}

export function AddToCart({ item }: { item: string }) {
  const [, setItems] = useState(cartState)
  return (
    <button type="button" onClick={() => setItems((items) => [...items, item])}>
      Add to cart
    </button>
  )
}
