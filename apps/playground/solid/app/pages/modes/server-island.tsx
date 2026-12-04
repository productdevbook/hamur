import { ServerIsland } from "@hamur/adapter-solid"

export default function Page() {
  return (
    <main>
      <h1>Server island</h1>
      <ServerIsland name="Cart" fallback={<p>Loading your cart</p>} />
    </main>
  )
}
