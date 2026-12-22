import { $, component$ } from "@qwik.dev/core"
import {
  useAsyncData,
  useCookie,
  useData,
  useFetch,
  useRequestHeader,
  useRequestURL,
  useRouter,
  useState,
  read,
} from "@hamur/adapter-qwik"
import { refreshCookie, reloadApp } from "hamur/app"
import { SharedCount } from "#app/components/shared-count.tsx"
import { loadHome } from "#server"

export const reads = { home: read(loadHome) }

export default component$(() => {
  const data = useData(reads)
  const answer = useAsyncData(
    "answer",
    $(async () => {
      await new Promise((done) => setTimeout(done, 20))
      return { value: 42 }
    }),
  )
  const counted = useFetch<{ count: number }>("/api/count")
  const count = useState("count", () => 1)
  const visits = useCookie<number>("visits", { default: () => 0 })
  const prefs = useState("prefs", () => ({ size: 1 }))
  const theme = useCookie("theme", { default: () => "light" })
  const agent = useRequestHeader("x-probe")
  const url = useRequestURL()
  const router = useRouter()
  return (
    <main>
      <h1>Data page</h1>
      <p id="data">Data: {data.value.home.greeting}</p>
      <p id="answer">
        Answer: {answer.data?.value ?? "none"} {answer.status}
      </p>
      <p id="counted">Counted: {counted.data?.count ?? "none"}</p>
      <button type="button" id="refresh" onClick$={() => counted.refresh()}>
        Refresh
      </button>
      <button type="button" id="refetch" onClick$={() => router.refresh()}>
        Read the page again
      </button>
      <p id="count">Count: {count.value}</p>
      <button type="button" id="bump" onClick$={() => count.value++}>
        Bump
      </button>
      <SharedCount id="shared" />
      <p id="visits">Visits: {visits.value}</p>
      <button type="button" id="visit" onClick$={() => visits.value++}>
        Visit
      </button>
      <p id="prefs">Size: {prefs.value.size}</p>
      <button type="button" id="grow" onClick$={() => (prefs.value = { size: prefs.value.size + 1 })}>
        Grow
      </button>
      <p id="theme">Theme: {theme.value}</p>
      <button type="button" id="dark" onClick$={() => (theme.value = "dark")}>
        Dark
      </button>
      <button type="button" id="reread-theme" onClick$={() => refreshCookie("theme")}>
        Reread theme
      </button>
      <button type="button" id="reload" onClick$={() => void reloadApp({ persistState: true, force: true })}>
        Reload with state
      </button>
      <p id="probe">Probe: {agent ?? "none"}</p>
      <p id="path">Path: {url.pathname}</p>
    </main>
  )
})
