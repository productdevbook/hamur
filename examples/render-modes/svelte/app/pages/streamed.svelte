<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"

  const getProduct = () => ({ title: "Lamp" })

  const listReviews = (): Promise<string[]> =>
    new Promise((resolve) => setTimeout(() => resolve(["Bright", "Sturdy"]), 300))

  export const reads = { product: read(getProduct), reviews: read(listReviews, undefined, { lazy: true }) }
</script>

<script lang="ts">
  import { Await, useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>{data.value.product.title}</h1>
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
