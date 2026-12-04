<script lang="ts">
  import { useState } from "@hamur/adapter-svelte"

  const greeting = useState("greeting", () => "server")
</script>

<main>
  <h1>State: {greeting.value}</h1>
</main>
