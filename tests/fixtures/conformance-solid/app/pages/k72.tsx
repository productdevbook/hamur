import { Link, useAsyncData, useRoute } from "@hamur/adapter-solid"
import { k72Item } from "#server"

export default function K72() {
  const route = useRoute()
  const { data } = useAsyncData(k72Item, () => ({ id: String(route().query.id ?? "a") }))
  return (
    <main>
      <h1>K72</h1>
      <p>{`Item: ${data()?.id ?? "loading"}`}</p>
      <Link to="/k72?id=b">Item b</Link>
      <Link to="/k73">Go away</Link>
    </main>
  )
}
