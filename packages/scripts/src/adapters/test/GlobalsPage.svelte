<script lang="ts">
  import { useScripts } from "../svelte-script.ts"
  import { support } from "./support.ts"

  const script = support<{ readonly current: string }>(useScripts())
</script>

<p>{`support: ${script?.status.current}`}</p>
