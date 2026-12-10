<script lang="ts" module>
  import { labelClassName } from '../../styles/label.ts'
</script>

<script lang="ts">
  import type { HTMLLabelAttributes } from 'svelte/elements'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLLabelAttributes & { ref?: HTMLLabelElement | null } = $props()
</script>

<!-- svelte-ignore a11y_label_has_associated_control -->
<label bind:this={ref} data-slot="label" class={cn(labelClassName, className)} {...restProps}>
  {@render children?.()}
</label>
