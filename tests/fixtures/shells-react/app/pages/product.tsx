import { Await, ServerIsland, useData, read } from "@hamur/adapter-react"
import { loadProduct, loadProductGreeting } from "#server"

export const reads = {
  product: read(loadProduct),
  greeting: read(loadProductGreeting, undefined, { lazy: true }),
}

export const meta = { rules: { prerender: "shell" } }

export default function Product() {
  const {
    product: { title },
    greeting,
  } = useData(reads)
  return (
    <main>
      <h1>{title}</h1>
      <Await resolve={greeting} fallback={<p id="greeting-fallback">Loading the greeting</p>}>
        {(text) => <p id="greeting">{text}</p>}
      </Await>
      <ServerIsland name="User" fallback={<p id="user-fallback">Loading the user</p>} />
    </main>
  )
}
