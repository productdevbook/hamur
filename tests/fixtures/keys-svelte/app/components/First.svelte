<script lang="ts">
  import { useState } from "@hamur/adapter-svelte"

  const value = useState("first", () => 10)
</script>

<p id="first">{value.value}</p>
