import { Await, useData } from "@hamur/adapter-react"

export default function Streamed() {
  const { title, reviews } = useData<{ title: string; reviews: Promise<string[]> }>()
  return (
    <main>
      <h1>{title}</h1>
      <Await resolve={reviews} fallback={<p>Loading reviews</p>} error={(error) => <p>{error.message}</p>}>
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
