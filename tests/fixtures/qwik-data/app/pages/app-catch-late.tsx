import { $, Catch, component$ } from "@qwik.dev/core"
import { useAsyncData } from "@hamur/adapter-qwik"
import { Filler } from "#app/components/filler.tsx"
import { Throws } from "#app/components/throws.tsx"

export default component$(() => {
  const entry = useAsyncData(
    "app-catch-late",
    $(async () => {
      await new Promise((done) => setTimeout(done, 50))
      return "loaded"
    }),
  )
  return (
    <main>
      <h1>App catch late page {entry.data}</h1>
      <Catch
        fallback$={$((error: Error) => (
          <p id="app-fallback">App fallback: {error.message}</p>
        ))}
      >
        <Throws message="caught by the app after the data" />
      </Catch>
      <Filler />
    </main>
  )
})
