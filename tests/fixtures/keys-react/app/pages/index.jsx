import { useAsyncData, useState } from "@hamur/adapter-react"
import { getPost } from "#server"
import { First, Second } from "../components/Counter.jsx"

export default function Index() {
  const [name] = useState("name", "Ada")
  const { data } = useAsyncData(getPost, { id: 1 })
  return (
    <main>
      <First />
      <Second />
      <p id="name">{name}</p>
      <p id="post">{JSON.stringify(data)}</p>
    </main>
  )
}
