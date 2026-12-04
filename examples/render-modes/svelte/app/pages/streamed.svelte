<script lang="ts">
  import { Await, useData } from "@hamur/adapter-svelte"
  import type { Route } from "./+types/streamed"

  const data = useData<Route.Name>()
</script>

<main>
  <h1>{data.value.title}</h1>
  <Await resolve={data.value.reviews}>
    {#snippet fallback()}<p>Loading reviews</p>{/snippet}
    {#snippet children(list)}
      <ul>
        {#each list as text (text)}
          <li>{text}</li>
        {/each}
      </ul>
    {/snippet}
  </Await>
</main>
