import { Link, useData, useRoute } from "@hamur/adapter-solid"

export default function Post() {
  const route = useRoute()
  const data = useData<{ title: string; at: number }>()
  return (
    <main>
      <h1>Post {route().params.slug}</h1>
      <p>Route: {route().path}</p>
      <p>
        Data: {data().title} at {data().at}
      </p>
      <nav>
        <Link to="/">Home</Link>
      </nav>
    </main>
  )
}
