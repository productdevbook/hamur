<script lang="ts">
  import { Link, useState } from "@hamur/adapter-svelte"

  const greeting = useState("greeting", () => "server")
</script>

<main>
  <h1>State: {greeting.value}</h1>
  <button type="button" onclick={() => (greeting.value = "client")}>Set client</button>
  <nav>
    <Link to="/">Home</Link>
  </nav>
</main>
