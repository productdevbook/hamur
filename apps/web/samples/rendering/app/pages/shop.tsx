import { ServerIsland } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"

export const meta = { rules: { swr: 60 } } satisfies PageMeta

export default function Shop() {
  return (
    <main>
      <h1>Shop</h1>
      <ServerIsland name="Cart" fallback={<p>Loading your cart</p>} />
    </main>
  )
}
