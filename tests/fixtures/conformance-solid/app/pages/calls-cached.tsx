import { $fetch } from "hamur/app"
import { Link, useAsyncData } from "@hamur/adapter-solid"

export default function CallsCached() {
  const { data } = useAsyncData("cached-count", () => $fetch<{ calls: number }>("/api/count"), {
    getCachedData: (key, app) => app.asyncData.get<{ calls: number }>(key)?.data,
  })
  return (
    <main>
      <h1>Calls cached</h1>
      <p>{`Calls: ${data()?.calls ?? "loading"}`}</p>
      <Link to="/about">About</Link>
    </main>
  )
}
