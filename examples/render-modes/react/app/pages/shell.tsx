import { Await, ServerIsland, useData } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import type { Route } from "./+types/shell"

export const meta = { rules: { prerender: "shell" } } satisfies PageMeta

export default function Shell() {
  const { name, stock } = useData<Route.Name>()
  return (
    <main>
      <h1>{name}</h1>
      <Await resolve={stock} fallback={<p>Checking stock</p>}>
        {(left) => <p>{`${left} left`}</p>}
      </Await>
      <ServerIsland name="Cart" fallback={<p>Loading your cart</p>} />
    </main>
  )
}
