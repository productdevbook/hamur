import { useAsyncData, useHead } from "../index.ts"

export default function HeadAsync() {
  useHead({ script: [{ innerHTML: "window.marker=1" }] })
  const a = useAsyncData<string>("a", async () => "A")
  return <p>{a.data() ?? "loading"}</p>
}
