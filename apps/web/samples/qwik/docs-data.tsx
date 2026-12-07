import { $, component$ } from "@qwik.dev/core"
import {
  ErrorBoundary,
  type ErrorBoundaryFallbackProps,
  HeadTitle,
  useAsyncData,
  useCookie,
  useData,
  useFetch,
  useSeoMeta,
  useState,
} from "@hamur/adapter-qwik"

const Fallback = component$((props: ErrorBoundaryFallbackProps) => (
  <p>
    {props.error.message} <button onClick$={() => props.reset()}>Retry</button>
  </p>
))

export default component$(() => {
  const data = useData<{ greeting: string }>()
  const stats = useAsyncData(
    "stats",
    $(async () => ({ visits: 42 })),
  )
  const posts = useFetch<{ title: string }[]>("/api/posts")
  const count = useState("count", () => 0)
  const theme = useCookie("theme", { default: () => "light" })
  useSeoMeta({ description: "The dashboard" })
  return (
    <main>
      <HeadTitle title="Dashboard" />
      <p>{data.value?.greeting}</p>
      <p>Visits: {stats.data?.visits}</p>
      <button onClick$={() => posts.refresh()}>Reload {posts.data?.length ?? 0} posts</button>
      <button onClick$={() => count.value++}>{count.value}</button>
      <button onClick$={() => (theme.value = theme.value === "light" ? "dark" : "light")}>{theme.value}</button>
      <ErrorBoundary fallback={Fallback}>
        <p>Children</p>
      </ErrorBoundary>
    </main>
  )
})
