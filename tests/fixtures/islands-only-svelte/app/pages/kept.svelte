<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Dynamic from "#app/islands/vue/Dynamic"
  import Elsewhere from "#app/islands/vue/Elsewhere"
  import Spread from "#app/islands/vue/Spread"

  const mode = "only"
  const extra = { props: { start: 2 } }
  const listed = [Elsewhere]
</script>

<main>
  <h1>Kept</h1>
  <Island component={Elsewhere} props={{ start: listed.length }} on="only" />
  <Island component={Spread} on="only" {...extra} />
  <Island component={Dynamic} props={{ start: 3 }} on={mode} />
</main>
