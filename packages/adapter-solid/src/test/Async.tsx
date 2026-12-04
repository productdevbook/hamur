import { useAsyncData } from "../index.ts"

export default function Async(props: { calls: string[]; lazy?: boolean }) {
  const a = useAsyncData<string>(
    "a",
    async () => {
      props.calls.push("a")
      return "A"
    },
    { lazy: props.lazy },
  )
  const b = a.data()
    ? useAsyncData<string>("b", async () => {
        props.calls.push("b")
        return `${a.data()}B`
      })
    : undefined
  return (
    <p>
      {a.data() ?? "loading"} {b?.data() ?? "loading"}
    </p>
  )
}
