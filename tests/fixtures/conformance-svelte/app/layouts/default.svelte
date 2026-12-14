<script lang="ts">
  import type { Snippet } from "svelte"
  import { useError, useHead } from "@hamur/adapter-svelte"

  let { children }: { children?: Snippet } = $props()

  useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
  const error = useError()
</script>

<div>
  <header>Conformance</header>
  {#if error.value}<p>K61 layout error {error.value.status}</p>{/if}
  {@render children?.()}
</div>
