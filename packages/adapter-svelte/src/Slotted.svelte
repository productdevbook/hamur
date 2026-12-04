<script lang="ts">
  import type { Component, Snippet } from "svelte"

  let {
    component: Island,
    props = {},
    slot,
  }: { component: Component<any>; props?: Record<string, unknown>; slot: Snippet } = $props()
</script>

<Island {...props} children={slot} />
