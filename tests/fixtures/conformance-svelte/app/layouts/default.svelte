<script lang="ts">
  import type { Snippet } from "svelte"
  import { useHead } from "@hamur/adapter-svelte"

  let { children }: { children?: Snippet } = $props()

  useHead({ title: "Layout", meta: [{ name: "description", content: "Conformance layout" }] })
</script>

<div>
  <header>Conformance</header>
  {@render children?.()}
</div>
