<script lang="ts">
  import { useState } from "@hamur/adapter-svelte"

  const value = useState("second", () => 20)
</script>

<p id="second">{value.value}</p>
