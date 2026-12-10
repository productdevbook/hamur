<script lang="ts">
  import type { HTMLOptgroupAttributes } from 'svelte/elements'
  import { nativeSelectOptGroupClassName } from '../../styles/native-select.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    children,
    ...restProps
  }: HTMLOptgroupAttributes & { ref?: HTMLOptGroupElement | null } = $props()
</script>

<optgroup
  bind:this={ref}
  data-slot="native-select-optgroup"
  class={cn(nativeSelectOptGroupClassName, className)}
  {...restProps}
>
  {@render children?.()}
</optgroup>
