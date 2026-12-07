import { $, component$ } from "@qwik.dev/core"
import {
  useAsyncData,
  useCookie,
  useData,
  useFetch,
  useRequestHeader,
  useRequestURL,
  useState,
} from "@hamur/adapter-qwik"
import { SharedCount } from "../components/shared-count.tsx"

export default component$(() => {
  const data = useData<{ greeting: string }>()
  const answer = useAsyncData(
    "answer",
    $(async () => {
      await new Promise((done) => setTimeout(done, 20))
      return { value: 42 }
    }),
  )
  const counted = useFetch<{ count: number }>("/api/count")
  const count = useState("count", () => 1)
  const theme = useCookie("theme", { default: () => "light" })
  const agent = useRequestHeader("x-probe")
  const url = useRequestURL()
  return (
    <main>
      <h1>Data page</h1>
      <p id="data">Data: {data.value?.greeting}</p>
      <p id="answer">
        Answer: {answer.data?.value ?? "none"} {answer.status}
      </p>
      <p id="counted">Counted: {counted.data?.count ?? "none"}</p>
      <button type="button" id="refresh" onClick$={() => counted.refresh()}>
        Refresh
      </button>
      <p id="count">Count: {count.value}</p>
      <button type="button" id="bump" onClick$={() => count.value++}>
        Bump
      </button>
      <SharedCount id="shared" />
      <p id="theme">Theme: {theme.value}</p>
      <button type="button" id="dark" onClick$={() => (theme.value = "dark")}>
        Dark
      </button>
      <p id="probe">Probe: {agent ?? "none"}</p>
      <p id="path">Path: {url.pathname}</p>
    </main>
  )
})
