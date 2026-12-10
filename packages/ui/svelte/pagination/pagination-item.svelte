<script lang="ts">
  import type { HTMLLiAttributes } from 'svelte/elements'

  let {
    ref = $bindable(null),
    children,
    ...restProps
  }: HTMLLiAttributes & { ref?: HTMLElement | null } = $props()
</script>

<li bind:this={ref} data-slot="pagination-item" {...restProps}>
  {@render children?.()}
</li>
