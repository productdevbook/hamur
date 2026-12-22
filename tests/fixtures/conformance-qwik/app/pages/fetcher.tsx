import { component$, useComputed$ } from "@qwik.dev/core"
import { Form, useData, read } from "@hamur/adapter-qwik"
import { likeFetcher, loadFetcher } from "#server"

export const reads = { fetcher: read(loadFetcher) }

export default component$(() => {
  const loaded = useData(reads)
  const data = useComputed$(() => loaded.value.fetcher)
  return (
    <main>
      <h1>Fetcher</h1>
      <p>{`Likes: ${data.value.likes}`}</p>
      <Form action={likeFetcher} instance="like">
        <button>Like</button>
      </Form>
      <Form action={likeFetcher} instance="first">
        <input type="hidden" name="wait" value="800" />
        <button>Slow first</button>
      </Form>
      <Form action={likeFetcher} instance="second">
        <input type="hidden" name="wait" value="800" />
        <button>Slow second</button>
      </Form>
    </main>
  )
})
