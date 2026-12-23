<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { getProduct, getReviews } from "#server"

  export const reads = {
    product: read(getProduct, { id: "lamp" }),
    reviews: read(getReviews, { id: "lamp" }, { lazy: true }),
  }
</script>

<script lang="ts">
  import { Await, useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>{data.value.product.name}</h1>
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
