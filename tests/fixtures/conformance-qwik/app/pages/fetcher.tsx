import { component$ } from "@qwik.dev/core"
import { Form, useData } from "@hamur/adapter-qwik"
import { likeFetcher } from "#server"

export default component$(() => {
  const data = useData<{ likes: number }>()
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
