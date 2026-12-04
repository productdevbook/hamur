import { definePlugin, useHydration } from "hamur/app"
import { createStore } from "zustand/vanilla"

export interface CartState {
  items: string[]
  servedAt: string
  add(item: string): void
}

type CartData = Pick<CartState, "items" | "servedAt">

export default definePlugin((app) => {
  let seed: CartData = { items: [], servedAt: app.event ? new Date().toISOString() : "" }
  useHydration(
    app,
    "cart",
    (): CartData => ({ items: cart.getState().items, servedAt: cart.getState().servedAt }),
    (value) => {
      seed = value
    },
  )
  const cart = createStore<CartState>((set) => ({
    ...seed,
    add: (item) => set((state) => ({ items: [...state.items, item] })),
  }))
  return { provide: { cart } }
})
