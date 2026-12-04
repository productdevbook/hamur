import { Await, useData } from "@hamur/adapter-solid"

export default function Streamed() {
  const data = useData<{ title: string; reviews: Promise<string[]> }>()
  return (
    <main>
      <h1>{data().title}</h1>
      <Await resolve={data().reviews} fallback={<p>Loading reviews</p>} error={(error) => <p>{error.message}</p>}>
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
