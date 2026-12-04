<script lang="ts">
  import { useScript } from "../svelte-script.ts"

  let { label }: { label: string } = $props()
  const script = useScript("/s.js")
</script>

<p>{`${label}: ${script.status.current}`}</p>
