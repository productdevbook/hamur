import { Form, useData, useForm, read } from "@hamur/adapter-solid"
import { likeFetcher, loadFetcher } from "#server"

export const reads = { fetcher: read(loadFetcher) }

export default function FetcherPage() {
  const loaded = useData(reads)
  const data = () => loaded().fetcher
  const runs = useForm(likeFetcher)
  const running = () => ["like", "first", "second"].filter((instance) => runs.for(instance).pending()).length
  return (
    <main>
      <h1>Fetcher</h1>
      <p>{`Likes: ${data().likes}`}</p>
      <Form action={likeFetcher} instance="like">
        <button>Like</button>
      </Form>
      <p>{`Like state: ${runs.for("like").pending() ? "submitting" : "idle"}`}</p>
      <Form action={likeFetcher} instance="first">
        <input type="hidden" name="wait" value="800" />
        <button>Slow first</button>
      </Form>
      <Form action={likeFetcher} instance="second">
        <input type="hidden" name="wait" value="800" />
        <button>Slow second</button>
      </Form>
      <p>{`Fetchers: ${running()}`}</p>
    </main>
  )
}
