<script module lang="ts">
  import { loadFetcher } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { fetcher: read(loadFetcher) }
</script>

<script lang="ts">
  import { Form, useData, useForm } from "@hamur/adapter-svelte"
  import { likeFetcher } from "#server"

  const loaded = useData(reads)
  const data = {
    get value() {
      return loaded.value.fetcher
    },
  }
  const runs = useForm(likeFetcher)
  const running = $derived(["like", "first", "second"].filter((instance) => runs.for(instance).pending).length)
</script>

<main>
  <h1>Fetcher</h1>
  <p>Likes: {data.value.likes}</p>
  <Form action={likeFetcher} instance="like">
    <button>Like</button>
  </Form>
  <p>Like state: {runs.for("like").pending ? "submitting" : "idle"}</p>
  <Form action={likeFetcher} instance="first">
    <input type="hidden" name="wait" value="800" />
    <button>Slow first</button>
  </Form>
  <Form action={likeFetcher} instance="second">
    <input type="hidden" name="wait" value="800" />
    <button>Slow second</button>
  </Form>
  <p>Fetchers: {running}</p>
</main>
