<script lang="ts">
  import { useState } from "@hamur/adapter-svelte"
  import First from "../components/First.svelte"
  import Second from "../components/Second.svelte"

  const third = useState("third", () => 30)
</script>

<main>
  <First />
  <Second />
  <p id="third">{third.value}</p>
</main>
