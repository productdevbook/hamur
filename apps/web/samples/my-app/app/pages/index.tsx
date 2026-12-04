import { Link, useAsyncData, useHead } from "@hamur/adapter-react"
import { getTime } from "#server"

export default function Home() {
  const { data } = useAsyncData(getTime)
  useHead({ title: "Home" })
  return (
    <main>
      <h1>Hello, Hamur</h1>
      <p>Server time: {data?.time}</p>
      <Link to="/contact">Contact</Link>
    </main>
  )
}
