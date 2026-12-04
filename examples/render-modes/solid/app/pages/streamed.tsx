import { Await, useData } from "@hamur/adapter-solid"
import type { Route } from "./+types/streamed"

export default function Streamed() {
  const data = useData<Route.Name>()
  return (
    <main>
      <h1>{data().title}</h1>
      <Await resolve={data().reviews} fallback={<p>Loading reviews</p>}>
        {(list) => (
          <ul>
            {list.map((text) => (
              <li>{text}</li>
            ))}
          </ul>
        )}
      </Await>
    </main>
  )
}
