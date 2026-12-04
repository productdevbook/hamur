<script lang="ts">
  import type { Snippet } from "svelte"
  import { useHead } from "@hamur/adapter-svelte"

  let { children }: { children?: Snippet } = $props()
  let count = $state<number>(0)
  useHead({ title: "Layout" })
</script>

<div>
  <header>
    <button type="button" onclick={() => count++}>Layout count {count}</button>
  </header>
  {@render children?.()}
</div>
