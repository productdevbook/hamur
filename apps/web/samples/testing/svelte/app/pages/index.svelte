<script lang="ts">
  import { useHead } from "@hamur/adapter-svelte"
  import Counter from "../components/Counter.svelte"

  useHead({ title: "Home" })
</script>

<main>
  <h1>Counter</h1>
  <Counter />
</main>
