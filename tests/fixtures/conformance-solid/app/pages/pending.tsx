import { useAsyncData, useFetch } from "@hamur/adapter-solid"

export default function Pending() {
  const slow = useFetch<{ v: string }>("/api/slow", { key: "pending-slow", lazy: true })
  const fail = useAsyncData<string>(
    "pending-fail",
    async () => {
      await new Promise((resolve) => setTimeout(resolve, 100))
      throw new Error("nope")
    },
    { server: false },
  )
  return (
    <main>
      <h1>Pending</h1>
      <p>{`Slow: ${slow.status()} pending=${slow.pending()}`}</p>
      <p>{`Fail: ${fail.status()} pending=${fail.pending()}`}</p>
      <button onClick={() => void slow.refresh()}>Refresh slow</button>
      <button onClick={() => slow.clear()}>Clear slow</button>
    </main>
  )
}
