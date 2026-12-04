import { Await, useData } from "@hamur/adapter-preact"
import type { Route } from "./+types/streamed"

export default function Streamed() {
  const { title, reviews } = useData<Route.Name>()
  return (
    <main>
      <h1>{title}</h1>
      <Await resolve={reviews} fallback={<p>Loading reviews</p>}>
        {(list) => (
          <ul>
            {list.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        )}
      </Await>
    </main>
  )
}
