import { useAsyncData } from "@hamur/adapter-solid"
import { k75Hello } from "#server"

export default function K75() {
  const { data, refresh } = useAsyncData(k75Hello, { name: "world" })
  return (
    <main>
      <h1>K75</h1>
      <p>{`Hello: ${data()?.hello ?? "loading"}`}</p>
      <button type="button" onClick={() => void refresh()}>
        Refresh
      </button>
    </main>
  )
}
