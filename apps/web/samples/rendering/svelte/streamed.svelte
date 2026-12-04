<script lang="ts">
  import { Await, useData } from "@hamur/adapter-svelte"

  const data = useData<{ title: string; reviews: Promise<string[]> }>()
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
    {#snippet error(error)}<p>{error.message}</p>{/snippet}
  </Await>
</main>
